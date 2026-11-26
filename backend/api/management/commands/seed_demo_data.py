"""Idempotent management command to seed realistic bilingual NICU demo data."""

import io
from datetime import date, timedelta

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.utils import timezone
from PIL import Image, ImageDraw

from accounts.models import CustomUser
from api.models import (
    Baby,
    BabyFacePhoto,
    BabyFootPrint,
    BabyRetinaPrint,
    BottleQRCode,
    EBMBottle,
    EBMUse,
    MilkVerification,
    MotherID,
    MotherInfo,
)


def _make_sample_image(label: str, bg_color: tuple[int, int, int], filename: str) -> ContentFile:
    img = Image.new('RGB', (360, 240), color=bg_color)
    draw = ImageDraw.Draw(img)
    draw.rectangle([12, 12, 348, 228], outline=(255, 255, 255), width=3)
    draw.text((28, 96), label, fill=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return ContentFile(buf.getvalue(), name=filename)


class Command(BaseCommand):
    help = 'Seed realistic bilingual NICU demo data (idempotent).'

    def handle(self, *args, **options):
        today = timezone.localdate()

        admin_user = self._upsert_user(
            username='admin_tawtheeq',
            email='admin@tawtheeq.local',
            password='TawtheeqAdmin!2026',
            first_name='Dr. Tariq',
            last_name='Al-Mansoor',
            role=CustomUser.Role.ADMIN,
            is_email_approved=True,
            is_staff=True,
            is_superuser=True,
            phone='+966500100100',
            address='NICU Clinical Administration, Riyadh',
        )
        nurse_sara = self._upsert_user(
            username='nurse_sara',
            email='sara.nurse@tawtheeq.local',
            password='TawtheeqNurse!2026',
            first_name='Sara',
            last_name='Al-Harbi',
            role=CustomUser.Role.NURSE,
            is_email_approved=True,
            phone='+966500100201',
            address='NICU Bay A - Shift 1',
        )
        nurse_omar = self._upsert_user(
            username='nurse_omar',
            email='omar.nurse@tawtheeq.local',
            password='TawtheeqNurse!2026',
            first_name='Omar',
            last_name='Hassan',
            role=CustomUser.Role.NURSE,
            is_email_approved=True,
            phone='+966500100202',
            address='NICU Bay A - Shift 1',
        )
        self._upsert_user(
            username='nurse_layla',
            email='layla.nurse@tawtheeq.local',
            password='TawtheeqNurse!2026',
            first_name='Layla',
            last_name='Nasser',
            role=CustomUser.Role.NURSE,
            is_email_approved=False,
            phone='+966500100203',
            address='NICU Onboarding - Pending Approval',
        )
        parent_mona = self._upsert_user(
            username='parent_mona',
            email='mona.parent@tawtheeq.local',
            password='TawtheeqParent!2026',
            first_name='Mona',
            last_name='Al-Qahtani',
            role=CustomUser.Role.PARENT,
            is_email_approved=True,
            phone='+966500100301',
            address='Al-Olaya District, Riyadh',
        )

        # Babies
        baby_1, _ = Baby.objects.get_or_create(
            mrn='MRN-2026-001',
            defaults={
                'name_en': 'Youssef Al-Qahtani',
                'name_ar': 'يوسف القحطاني',
                'visit_number': 'VIS-88401',
                'passport_or_id': 'NID-109822310',
                'birth_certificate_id': 'BC-2026-00412',
                'date_of_birth': today - timedelta(days=14),
                'current_date': today,
                'days_of_life': 14,
                'gestational_age_at_birth': 31,
                'corrected_gestational_age': 33,
                'gender': 'male',
                'birth_weight': 1480.0,
                'parent': parent_mona,
            },
        )
        baby_2, _ = Baby.objects.get_or_create(
            mrn='MRN-2026-002',
            defaults={
                'name_en': 'Noura Al-Dosari',
                'name_ar': 'نورة الدوسري',
                'visit_number': 'VIS-88409',
                'passport_or_id': 'NID-109844120',
                'birth_certificate_id': 'BC-2026-00419',
                'date_of_birth': today - timedelta(days=9),
                'current_date': today,
                'days_of_life': 9,
                'gestational_age_at_birth': 33,
                'corrected_gestational_age': 34,
                'gender': 'female',
                'birth_weight': 1820.0,
            },
        )
        baby_3, _ = Baby.objects.get_or_create(
            mrn='MRN-2026-003',
            defaults={
                'name_en': 'Kareem El-Sayed',
                'name_ar': 'كريم السيد',
                'visit_number': 'VIS-88422',
                'passport_or_id': 'PAS-A7741209',
                'birth_certificate_id': 'BC-2026-00431',
                'date_of_birth': today - timedelta(days=5),
                'current_date': today,
                'days_of_life': 5,
                'gestational_age_at_birth': 29,
                'corrected_gestational_age': 30,
                'gender': 'male',
                'birth_weight': 1190.0,
            },
        )

        # Mothers & Biometrics
        self._seed_mother_and_biometrics(
            baby_1,
            name_en='Mona Al-Qahtani',
            name_ar='منى القحطاني',
            age=29,
            mother_mrn='MMRN-5501',
            gravida=2,
            para=2,
            abortion=0,
            delivery_date=baby_1.date_of_birth,
            delivery_type=MotherInfo.DeliveryType.C_SECTION,
        )
        self._seed_mother_and_biometrics(
            baby_2,
            name_en='Huda Al-Dosari',
            name_ar='هدى الدوسري',
            age=32,
            mother_mrn='MMRN-5509',
            gravida=3,
            para=2,
            abortion=1,
            delivery_date=baby_2.date_of_birth,
            delivery_type=MotherInfo.DeliveryType.NORMAL,
        )
        self._seed_mother_and_biometrics(
            baby_3,
            name_en='Salma El-Sayed',
            name_ar='سلمى السيد',
            age=26,
            mother_mrn='MMRN-5522',
            gravida=1,
            para=1,
            abortion=0,
            delivery_date=baby_3.date_of_birth,
            delivery_type=MotherInfo.DeliveryType.C_SECTION,
        )

        # EBM Bottles + Auto-generated QR Codes
        b1_bottle_1 = self._upsert_bottle(
            baby_1,
            unique_number='EBM-2026-001-B01',
            bottle_number=1,
            order=1,
            volume_ml=45.0,
            date_expressed=today - timedelta(days=2),
            date_delivered=today - timedelta(days=2),
            expires_at=today + timedelta(days=2),
            variable_volume=False,
        )
        b1_bottle_2 = self._upsert_bottle(
            baby_1,
            unique_number='EBM-2026-001-B02',
            bottle_number=2,
            order=2,
            volume_ml=60.0,
            date_expressed=today - timedelta(days=1),
            date_delivered=today - timedelta(days=1),
            expires_at=today + timedelta(days=3),
            variable_volume=True,
        )
        b2_bottle_1 = self._upsert_bottle(
            baby_2,
            unique_number='EBM-2026-002-B01',
            bottle_number=1,
            order=1,
            volume_ml=50.0,
            date_expressed=today - timedelta(days=1),
            date_delivered=today,
            expires_at=today + timedelta(days=3),
            variable_volume=False,
        )
        b3_bottle_1 = self._upsert_bottle(
            baby_3,
            unique_number='EBM-2026-003-B01',
            bottle_number=1,
            order=1,
            volume_ml=30.0,
            date_expressed=today,
            date_delivered=today,
            expires_at=today + timedelta(days=4),
            variable_volume=True,
        )

        # EBM Usage record
        if not EBMUse.objects.filter(ebm_bottle=b1_bottle_1).exists():
            EBMUse.objects.create(
                ebm_bottle=b1_bottle_1,
                volume_used_ml=38.0,
                recorded_by=nurse_sara,
                notes='Morning NICU feed tolerated well; 7 mL discarded per protocol.',
            )

        # Milk Verifications (1 verified, 1 pending Nurse 2, 1 failed safety stop)
        if not MilkVerification.objects.filter(baby=baby_1, bottle=b1_bottle_1).exists():
            MilkVerification.objects.create(
                baby=baby_1,
                bottle=b1_bottle_1,
                nurse_one=nurse_sara,
                nurse_two=nurse_omar,
                verified=True,
                status=MilkVerification.VerificationStatus.VERIFIED,
                verify_face_with_qr=True,
                verify_footprint_with_qr=True,
                verify_mother_id_or_fingerprint=True,
                verified_at=timezone.now() - timedelta(hours=3),
                notes='Routine 08:00 feed verified by dual-nurse check.',
            )

        if not MilkVerification.objects.filter(baby=baby_1, bottle=b1_bottle_2).exists():
            MilkVerification.objects.create(
                baby=baby_1,
                bottle=b1_bottle_2,
                nurse_one=nurse_sara,
                verified=False,
                status=MilkVerification.VerificationStatus.PENDING,
                verify_face_with_qr=True,
                verify_footprint_with_qr=True,
                notes='Awaiting Nurse 2 counter-sign for afternoon feed.',
            )

        if not MilkVerification.objects.filter(baby=baby_2, bottle=b3_bottle_1).exists():
            MilkVerification.objects.create(
                baby=baby_2,
                bottle=b3_bottle_1,
                nurse_one=nurse_omar,
                verified=False,
                status=MilkVerification.VerificationStatus.FAILED,
                match_with_mother=False,
                failure_reason='This milk does not belong to this baby. Do not give the milk.',
                notes='Prevented near-miss: wrong tray bottle caught during QR scan.',
            )

        self.stdout.write(
            self.style.SUCCESS(
                f'Tawtheeq demo data ready (Admin: {admin_user.username}, '
                f'Babies: {Baby.objects.count()}, Bottles: {EBMBottle.objects.count()}, '
                f'Verifications: {MilkVerification.objects.count()}).'
            )
        )

    def _upsert_user(self, username, email, password, **extra):
        user, created = CustomUser.objects.get_or_create(
            username=username,
            defaults={'email': email, **extra},
        )
        if created:
            user.set_password(password)
            user.save()
        return user

    def _seed_mother_and_biometrics(
        self,
        baby,
        name_en,
        name_ar,
        age,
        mother_mrn,
        gravida,
        para,
        abortion,
        delivery_date,
        delivery_type,
    ):
        MotherInfo.objects.get_or_create(
            baby=baby,
            defaults={
                'name_en': name_en,
                'name_ar': name_ar,
                'age': age,
                'mother_mrn': mother_mrn,
                'gravida': gravida,
                'para': para,
                'abortion': abortion,
                'delivery_date': delivery_date,
                'delivery_type': delivery_type,
            },
        )
        if not MotherID.objects.filter(baby=baby).exists():
            MotherID.objects.create(
                baby=baby,
                id_image=_make_sample_image(
                    f'MOTHER ID\n{mother_mrn}', (15, 118, 110), f'mother_id_{baby.mrn}.png'
                ),
            )
        if not BabyFacePhoto.objects.filter(baby=baby).exists():
            BabyFacePhoto.objects.create(
                baby=baby,
                photo=_make_sample_image(
                    f'BABY FACE\n{baby.mrn}', (30, 64, 175), f'face_{baby.mrn}.png'
                ),
            )
        if not BabyFootPrint.objects.filter(baby=baby).exists():
            BabyFootPrint.objects.create(
                baby=baby,
                image=_make_sample_image(
                    f'FOOTPRINT\n{baby.mrn}', (67, 56, 202), f'footprint_{baby.mrn}.png'
                ),
            )
        if not BabyRetinaPrint.objects.filter(baby=baby).exists():
            BabyRetinaPrint.objects.create(
                baby=baby,
                image=_make_sample_image(
                    f'RETINA SCAN\n{baby.mrn}', (15, 23, 42), f'retina_{baby.mrn}.png'
                ),
            )

    def _upsert_bottle(self, baby, unique_number, bottle_number, order, volume_ml, **extra):
        bottle, _ = EBMBottle.objects.get_or_create(
            unique_number=unique_number,
            defaults={
                'baby': baby,
                'bottle_number': bottle_number,
                'order': order,
                'volume_ml': volume_ml,
                **extra,
            },
        )
        if not BottleQRCode.objects.filter(unique_number=unique_number).exists():
            BottleQRCode.objects.create(
                baby=baby,
                bottle_number=bottle_number,
                unique_number=unique_number,
            )
        return bottle
