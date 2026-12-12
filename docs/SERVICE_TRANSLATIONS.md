# Service translations

The owner enters French service text. Blank English fields are translated by a local LibreTranslate server when the service is saved. Text supplied in English fields overrides automatic translation. Clearing an English field restores automatic translation for that field on the next save.

Saved English content is used in the customer catalog, service details, appointment selector, and owner catalog. Blank English custom pricing labels are translated alongside the rest of the service. Owners can enter a manual English label for each custom pricing option.

The built-in catalog includes both languages. For an older custom service without stored English translations, open the service in the owner portal and save it with automatic translation or enter the English text manually. Until then the application shows the source text.

## Run locally

Start Docker Desktop and run the launcher from the repository root in PowerShell.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-Hinkle.ps1
```

Compose starts PostgreSQL and LibreTranslate. The translator downloads its English and French language models on its first start. The named translation-models volume retains them. Allow additional time and disk space for this initial setup.

The backend uses http://localhost:5000 by default. Set hinkle.translation.url to another LibreTranslate instance when deploying.

Automatic translation uses LibreTranslate POST /translate with French source, English target and a batch of plain text strings. Requests stay on the local machine in the supplied setup.

A translation failure aborts saving and keeps the form open. The owner can retry or provide all English fields manually. Manual completion works while the translation server is unavailable.

The V16 and V17 migrations add storage for service translations, custom pricing translations, and inclusion order. Start the backend to apply the migrations through Flyway. No database reset is required.

The launcher detects the known duplicate WHERE syntax error in data-local.sql and skips that demo initializer for the launch. Existing data is retained. A fresh database will have migration data but no fixtures from data-local.sql.
