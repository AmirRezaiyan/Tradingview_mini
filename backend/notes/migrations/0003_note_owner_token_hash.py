from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("notes", "0002_remove_note_title_note_symbol"),
    ]

    operations = [
        migrations.AddField(
            model_name="note",
            name="owner_token_hash",
            field=models.CharField(blank=True, db_index=True, max_length=64, null=True),
        ),
    ]
