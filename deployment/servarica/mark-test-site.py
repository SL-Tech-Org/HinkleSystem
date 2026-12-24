from pathlib import Path

banner = (
    '<div role="status" style="position:relative;z-index:9999;'
    'padding:8px 16px;text-align:center;background:#6b4300;'
    'color:#fff;font:600 14px system-ui,sans-serif">'
    'VERSION DE TEST / TEST VERSION &mdash; '
    'Aucune r&eacute;servation r&eacute;elle / No real bookings'
    '</div>'
)

for portal in ('custFrontend', 'empFrontend'):
    index = Path('frontend/dist') / portal / 'browser/index.html'
    text = index.read_text()
    if text.count('<body>') != 1:
        raise SystemExit(f'Unexpected body tag in {index}')
    index.write_text(text.replace('<body>', f'<body>\n{banner}', 1))
