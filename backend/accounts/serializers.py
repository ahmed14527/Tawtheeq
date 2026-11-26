from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from api.services import validate_image_file
from .models import CustomUser, LoginHistory


class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        required=False,
        validators=[validate_password],
    )

    class Meta:
        model = CustomUser
        fields = [
            'id',
            'first_name',
            'last_name',
            'username',
            'email',
            'phone',
            'picture',
            'address',
            'role',
            'is_email_approved',
            'is_active',
            'date_joined',
            'last_login',
            'password',
        ]
        read_only_fields = ['id', 'date_joined', 'last_login']

    def validate_picture(self, value):
        validate_image_file(value)
        return value

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        if not password:
            raise serializers.ValidationError({'password': 'Password is required when creating a user.'})
        return CustomUser.objects.create_user(password=password, **validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        required=True,
        validators=[validate_password],
    )
    password2 = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = CustomUser
        fields = (
            'id',
            'username',
            'password',
            'password2',
            'email',
            'first_name',
            'last_name',
            'phone',
            'address',
            'picture',
            'role',
            'is_email_approved',
        )
        read_only_fields = ('id', 'is_email_approved')

    def validate_role(self, value):
        # Prevent privilege escalation: public registration cannot assign Admin role
        if value not in (CustomUser.Role.NURSE, CustomUser.Role.PARENT):
            raise serializers.ValidationError(
                'Public registration is only available for Nurse or Parent roles.'
            )
        return value

    def validate_picture(self, value):
        validate_image_file(value)
        return value

    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({'password': 'Passwords do not match.'})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password2')
        role = validated_data.get('role', CustomUser.Role.PARENT)
        # Nurses require explicit administrator approval before clinical verification sign-offs
        validated_data['is_email_approved'] = role != CustomUser.Role.NURSE
        return CustomUser.objects.create_user(**validated_data)


class LoginHistorySerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)

    class Meta:
        model = LoginHistory
        fields = ['id', 'user', 'username', 'user_role', 'ip_address', 'user_agent', 'login_time']
        read_only_fields = fields


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = [
            'id',
            'username',
            'first_name',
            'last_name',
            'email',
            'role',
            'phone',
            'picture',
            'address',
            'is_email_approved',
            'is_active',
            'date_joined',
            'last_login',
        ]
        read_only_fields = [
            'id',
            'username',
            'email',
            'role',
            'is_email_approved',
            'is_active',
            'date_joined',
            'last_login',
        ]

    def validate_picture(self, value):
        validate_image_file(value)
        return value


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        token['role'] = user.role
        token['is_email_approved'] = user.is_email_approved
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        request = self.context.get('request')
        picture_url = None
        if self.user.picture:
            picture_url = (
                request.build_absolute_uri(self.user.picture.url)
                if request
                else self.user.picture.url
            )
        data['user'] = {
            'id': self.user.id,
            'username': self.user.username,
            'first_name': self.user.first_name,
            'last_name': self.user.last_name,
            'email': self.user.email,
            'role': self.user.role,
            'is_email_approved': self.user.is_email_approved,
            'picture': picture_url,
        }
        return data


class ApproveRejectNurseSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=['approve', 'reject'])


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField(required=False, allow_blank=True)
