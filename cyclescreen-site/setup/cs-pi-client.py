#!/usr/bin/env python3
"""
CycleScreen — Raspberry Pi Client
==================================
Tiny script that runs on each Pi to:
  1. Send periodic heartbeats to the admin so it shows "ONLINE"
  2. Boot the kiosk URL in fullscreen Chromium on startup

Install on Pi:
    sudo apt install python3-pip chromium-browser unclutter
    pip3 install requests
    sudo cp cs-pi-client.py /opt/cyclescreen/
    sudo cp cyclescreen.service /etc/systemd/system/
    sudo systemctl enable cyclescreen
    sudo systemctl start cyclescreen

Set env vars in /etc/environment:
    CS_DEVICE_ID=cs-pi-001
    CS_API_URL=https://<your-project>.supabase.co
    CS_API_KEY=<anon-key>
    CS_SHOP_SLUG=velektro
"""
import os
import time
import socket
import subprocess
import requests
from datetime import datetime

# ────────── CONFIG ──────────
DEVICE_ID    = os.environ.get('CS_DEVICE_ID', 'cs-pi-dev')
API_URL      = os.environ.get('CS_API_URL', '').rstrip('/')
API_KEY      = os.environ.get('CS_API_KEY', '')
SHOP_SLUG    = os.environ.get('CS_SHOP_SLUG', 'velektro')
HEARTBEAT_SEC = 30
FIRMWARE     = 'v2.1.4'

def get_local_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('8.8.8.8', 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return '0.0.0.0'

def send_heartbeat():
    """POST to Supabase REST API: update devices table for this device."""
    if not API_URL or not API_KEY:
        print(f'[{datetime.now().isoformat()}] [warn] No API_URL/API_KEY — skipping (demo mode)')
        return False

    url = f'{API_URL}/rest/v1/devices?id=eq.{DEVICE_ID}'
    headers = {
        'apikey': API_KEY,
        'Authorization': f'Bearer {API_KEY}',
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
    }
    payload = {
        'last_heartbeat': datetime.utcnow().isoformat() + 'Z',
        'firmware': FIRMWARE,
        'ip': get_local_ip(),
    }
    try:
        r = requests.patch(url, json=payload, headers=headers, timeout=5)
        ok = r.status_code in (200, 204)
        print(f'[{datetime.now().isoformat()}] heartbeat {DEVICE_ID} → {"OK" if ok else f"FAIL {r.status_code}"}')
        return ok
    except Exception as e:
        print(f'[{datetime.now().isoformat()}] heartbeat error: {e}')
        return False

def launch_kiosk():
    """Start Chromium in fullscreen kiosk mode pointing to the kiosk URL."""
    if not API_URL:
        url = f'file:///opt/cyclescreen/kiosk.html?shop={SHOP_SLUG}'
    else:
        url = f'https://cyclescreen.io/kiosk.html?shop={SHOP_SLUG}'

    cmd = [
        'chromium-browser',
        '--kiosk',
        '--noerrdialogs',
        '--disable-infobars',
        '--no-first-run',
        '--start-fullscreen',
        '--disable-pinch',
        '--overscroll-history-navigation=0',
        '--disable-features=Translate',
        url,
    ]
    print(f'[{datetime.now().isoformat()}] Launching kiosk → {url}')
    return subprocess.Popen(cmd)

def main():
    print(f'CycleScreen Pi Client starting · device_id={DEVICE_ID} · shop={SHOP_SLUG}')

    # Launch the kiosk browser in the background
    kiosk_proc = launch_kiosk()

    # Heartbeat loop
    try:
        while True:
            send_heartbeat()

            # Restart kiosk if Chromium has crashed
            if kiosk_proc.poll() is not None:
                print(f'[{datetime.now().isoformat()}] Kiosk process exited (code {kiosk_proc.returncode}). Restarting…')
                time.sleep(2)
                kiosk_proc = launch_kiosk()

            time.sleep(HEARTBEAT_SEC)
    except KeyboardInterrupt:
        print('\nShutting down…')
        kiosk_proc.terminate()

if __name__ == '__main__':
    main()
