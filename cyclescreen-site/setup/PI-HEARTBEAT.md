# Raspberry Pi setup

Hoe je elke Pi-kiosk live krijgt + heartbeat naar je admin.

## Hardware

- Raspberry Pi 4 (4GB) — €60
- 32" touchscreen (HDMI + USB voor touch) — €350
- 5V/3A USB-C voeding — €15
- microSD 32GB — €10
- (optioneel) stalen voet — €120

Totaal: ~€555 hardware kost.

## Software setup (15 min per Pi)

### 1. OS installeren

Flash **Raspberry Pi OS Desktop** (Bookworm) op de microSD met
[Raspberry Pi Imager](https://www.raspberrypi.com/software/).

Tijdens flashing: gebruik **Pre-configure** → enable SSH, set username/password.

### 2. Boot de Pi + log in via SSH

```bash
ssh pi@<pi-ip>
```

### 3. Dependencies

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y chromium-browser unclutter python3-pip
pip3 install requests --break-system-packages
```

`unclutter` verbergt de muiscursor in kiosk-modus.

### 4. CycleScreen client installeren

```bash
sudo mkdir -p /opt/cyclescreen
sudo cp cs-pi-client.py /opt/cyclescreen/
sudo cp cyclescreen.service /etc/systemd/system/
sudo chmod +x /opt/cyclescreen/cs-pi-client.py
```

### 5. Config

Maak `/etc/cyclescreen.env`:

```bash
sudo nano /etc/cyclescreen.env
```

Plak:

```env
CS_DEVICE_ID=cs-pi-001
CS_API_URL=https://xxxxx.supabase.co
CS_API_KEY=eyJhbGciOi...
CS_SHOP_SLUG=velektro
```

> Krijg API_URL en API_KEY van Supabase Settings → API.
> Elke Pi krijgt een uniek `CS_DEVICE_ID` (cs-pi-001, cs-pi-002, ...).

### 6. Service activeren

```bash
sudo systemctl daemon-reload
sudo systemctl enable cyclescreen
sudo systemctl start cyclescreen
```

Check status:

```bash
sudo systemctl status cyclescreen
journalctl -u cyclescreen -f
```

### 7. Auto-boot in kiosk-modus

Pas `~/.config/lxsession/LXDE-pi/autostart` aan zodat het systeem
direct in de service draait:

```bash
sudo nano /etc/xdg/lxsession/LXDE-pi/autostart
```

Voeg toe:

```
@xset s off
@xset -dpms
@xset s noblank
@unclutter -idle 0.1 -root
```

(Het Chromium-kiosk wordt door de Python-service gestart.)

Reboot:

```bash
sudo reboot
```

### 8. Verifieer in je admin

Open `admin.html` → sectie "Schermen & Pi devices" → de Pi met
`cs-pi-001` zou nu **ONLINE** moeten staan, met de IP en firmware
correct ingevuld.

---

## Troubleshooting

**Pi toont "OFFLINE" in admin:**
- Check `journalctl -u cyclescreen -f` voor heartbeat-errors
- Verifieer `CS_API_URL` en `CS_API_KEY` in `/etc/cyclescreen.env`
- Test handmatig: `sudo systemctl restart cyclescreen`

**Chromium start niet in kiosk-mode:**
- Pi heeft geen actieve display? Sluit scherm aan en log lokaal in
- `DISPLAY=:0` correct? Test: `sudo -u pi DISPLAY=:0 chromium-browser`

**Heartbeat sturing werkt niet:**
- Test connectivity: `curl https://<your-project>.supabase.co/rest/v1/devices`
- Verifieer RLS policies in Supabase — anon key moet PATCH op devices kunnen

---

## Multi-device beheer

Voor 18+ Pi units:
- Gebruik [Balena](https://balena.io) of [PiKVM](https://pikvm.org) voor remote management
- Of: SSH-script over alle IPs heen om bulk-updates te pushen
- Of: voeg een MQTT-client toe aan `cs-pi-client.py` voor realtime control vanuit admin

---

## Optionele upgrades

- **Auto-update**: cron job die elke nacht `git pull` doet op het project
- **Crash-recovery**: systemd herstart al, maar voeg een watchdog timer toe
- **Stats**: stuur ook CPU temp, memory, uptime mee in heartbeat
- **VPN**: tunnel naar je admin-server voor secure remote access
