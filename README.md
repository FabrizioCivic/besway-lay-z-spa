```markdown
# homebridge-bestway (starter)

This plugin is a starter Homebridge platform that integrates Bestway / Lay-Z-Spa cloud API.

Config (add to platform section in Homebridge config.json):
```json
{
  "platform": "BestwayPlatform",
  "username": "you@example.com",
  "password": "yourpassword",
  "apiRoot": "https://iot2.bestway.com"
}
```

Notes:
- apiRoot: EU/US endpoints differ; use the same endpoints as used by the HA integration if you know them.
- This is a scaffold. Please test carefully with your account and device.
```