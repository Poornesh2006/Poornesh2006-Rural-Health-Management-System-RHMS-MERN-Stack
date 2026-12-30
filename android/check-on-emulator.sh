#!/usr/bin/env bash
# Used by .github/workflows/android-check.yml. Needs a running emulator and rhms.apk.
set -u
APP=com.onrender.rhmsvillageclinic
mkdir -p pictures
failed=0
screen() { adb exec-out screencap -p > "pictures/$1.png"; adb shell uiautomator dump /sdcard/screen.xml > /dev/null 2>&1; adb exec-out cat /sdcard/screen.xml > "pictures/$1.xml"; }
check() { if eval "$2"; then echo "PASS  $1"; else echo "FAIL  $1"; failed=1; fi; }
open_app() { adb shell am force-stop com.android.chrome; adb shell monkey -p $APP -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1; }

adb shell pm list packages | grep -E 'chrome|webview'
adb shell dumpsys package com.android.chrome | grep -m1 versionName
# Skips Chrome's own welcome screens on a brand-new emulator.
adb shell "echo '_ --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line"
adb shell am set-debug-app --persistent com.android.chrome

check "installs" "adb install rhms.apk | grep -q Success"
adb shell pm grant $APP android.permission.POST_NOTIFICATIONS
sleep 20
adb shell pm get-app-links $APP | tee pictures/links.txt
open_app
for _ in $(seq 1 12); do sleep 10; screen open; grep -q 'Sign in to RHMS' pictures/open.xml && break; done
adb shell dumpsys activity activities | grep -m3 -E 'topResumedActivity|ResumedActivity' | tee pictures/activity.txt
adb logcat -d -v brief > pictures/log.txt
grep -E "AndroidRuntime|TWA|TrustedWeb|CustomTab|DigitalAsset|OriginVerif|rhmsvillage" pictures/log.txt | grep -v "PackageManager\|dex2oat" | tail -40
check "opens at the sign-in page" "grep -q 'Sign in to RHMS' pictures/open.xml"
check "no browser bar" "grep -q 'Sign in to RHMS' pictures/open.xml && ! grep -qE 'id/(url_bar|location_bar|toolbar|title_url|custom_tabs)|onrender\.com' pictures/open.xml"

sleep 15 # the app keeps its files for later
adb shell svc wifi disable; adb shell svc data disable; sleep 5
open_app
for _ in $(seq 1 4); do sleep 8; screen offline; grep -q 'Sign in to RHMS' pictures/offline.xml && break; done
check "opens without internet" "grep -q 'Sign in to RHMS' pictures/offline.xml"
adb shell svc wifi enable; adb shell svc data enable
exit $failed
