#!/usr/bin/env bash
set -u

TMP="/c/Users/Admin/AppData/Local/Temp/opencode/studio-smoke"
mkdir -p "$TMP"
API="http://127.0.0.1:8010"
IDP="http://uticlass.test"
ORIGIN="http://127.0.0.1:5174"
JAR_PLAY="$TMP/play.jar"
JAR_IDP="$TMP/idp.jar"
rm -f "$JAR_PLAY" "$JAR_IDP" "$TMP"/*.hdr "$TMP"/*.json

step() { printf '\n== %s\n' "$1"; }

step "1. guest session (expect 401)"
curl -s -o "$TMP/guest.json" -w "status=%{http_code}\n" -H "Origin: $ORIGIN" -H "Accept: application/json" "$API/api/v1/auth/session"

step "2. UtiClass login session + csrf"
curl -s -c "$JAR_IDP" "$IDP/login" -o "$TMP/login.html" -w "status=%{http_code}\n"
XSRF_IDP_RAW=$(awk '$6=="XSRF-TOKEN" {print $7}' "$JAR_IDP" | tail -1)
XSRF_IDP=$(python -c "import urllib.parse,sys; print(urllib.parse.unquote(sys.argv[1]))" "$XSRF_IDP_RAW")
printf 'xsrf_idp_len=%s\n' "${#XSRF_IDP}"

step "3. UtiClass login submit (teacher)"
curl -s -b "$JAR_IDP" -c "$JAR_IDP" -X POST "$IDP/login" \
  -H "Content-Type: application/json" -H "Accept: application/json" \
  -H "X-XSRF-TOKEN: $XSRF_IDP" -H "X-Requested-With: XMLHttpRequest" \
  -H "Origin: $IDP" -H "Referer: $IDP/login" \
  --data '{"identity":"smoke.teacher@utiverse.app","password":"password"}' \
  -o "$TMP/idp-login.json" -w "status=%{http_code} redirect=%{redirect_url}\n"
head -c 300 "$TMP/idp-login.json"; printf '\n'

step "4. start UtiPlay login (expect 302 to UtiClass authorize)"
curl -s -c "$JAR_PLAY" -b "$JAR_PLAY" "$API/auth/uticlass/redirect" -D "$TMP/redirect.hdr" -o /dev/null -w "status=%{http_code}\n"
AUTH_URL=$(grep -i '^location:' "$TMP/redirect.hdr" | tr -d '\r' | sed 's/^[Ll]ocation: //')
printf 'authorize_url=%s\n' "$AUTH_URL"

step "5. authorize at UtiClass (expect 302 to UtiPlay callback)"
curl -s -b "$JAR_IDP" -c "$JAR_IDP" "$AUTH_URL" -D "$TMP/authz.hdr" -o /dev/null -w "status=%{http_code}\n"
CALLBACK=$(grep -i '^location:' "$TMP/authz.hdr" | tr -d '\r' | sed 's/^[Ll]ocation: //')
printf 'callback_url=%s\n' "$CALLBACK"
case "$CALLBACK" in
  *"/auth/uticlass/callback"*) : ;;
  *) printf 'ABORT: authorize tidak mengarah ke callback UtiPlay (kemungkinan belum login)\n'; exit 1 ;;
esac

step "6. UtiPlay callback (expect 302 to frontend /auth/callback)"
curl -s -b "$JAR_PLAY" -c "$JAR_PLAY" "$CALLBACK" -D "$TMP/cb.hdr" -o /dev/null -w "status=%{http_code}\n"
grep -i '^location:' "$TMP/cb.hdr" | tr -d '\r'

step "7. authenticated session"
curl -s -b "$JAR_PLAY" -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  "$API/api/v1/auth/session" -o "$TMP/session.json" -w "status=%{http_code}\n"
python - "$TMP/session.json" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding='utf-8')).get('data', {})
print('name=%s status=%s memberships=%s' % (
    data.get('name'), data.get('status'),
    [(m.get('role'), m.get('status')) for m in data.get('memberships', [])],
))
PY

step "8. csrf cookie"
curl -s -b "$JAR_PLAY" -c "$JAR_PLAY" -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" "$API/sanctum/csrf-cookie" -o /dev/null -w "status=%{http_code}\n"
XSRF_RAW=$(awk '$6=="XSRF-TOKEN" {print $7}' "$JAR_PLAY" | tail -1)
XSRF=$(python -c "import urllib.parse,sys; print(urllib.unquote(sys.argv[1]))" "$XSRF_RAW" 2>/dev/null || python -c "import urllib.parse,sys; print(urllib.parse.unquote(sys.argv[1]))" "$XSRF_RAW")
printf 'xsrf_len=%s\n' "${#XSRF}"

step "9. create pack"
RUN_TAG=$(date +%s)
curl -s -b "$JAR_PLAY" -X POST "$API/api/v1/utiplay/pick-a-side/packs" \
  -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -H "X-XSRF-TOKEN: $XSRF" \
  --data "{\"name\":\"Smoke Studio Pack $RUN_TAG\",\"description\":\"Paket smoke lokal\",\"subject\":\"Bahasa Inggris\",\"grade_level\":\"VIII\",\"visibility\":\"private\"}" \
  -o "$TMP/pack.json" -w "status=%{http_code}\n"
PACK_ID=$(python -c "import json,sys; print(json.load(open(sys.argv[1], encoding='utf-8'))['data']['id'])" "$TMP/pack.json")
PACK_SLUG=$(python -c "import json,sys; print(json.load(open(sys.argv[1], encoding='utf-8'))['data']['slug'])" "$TMP/pack.json")
printf 'pack_id=%s slug=%s\n' "$PACK_ID" "$PACK_SLUG"

step "10. publish before questions (expect 422)"
curl -s -b "$JAR_PLAY" -X POST "$API/api/v1/utiplay/pick-a-side/packs/$PACK_ID/publish" \
  -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -H "X-XSRF-TOKEN: $XSRF" --data '{}' \
  -o "$TMP/publish-early.json" -w "status=%{http_code}\n"
cat "$TMP/publish-early.json"; printf '\n'

step "11. add 5 questions"
for i in 1 2 3 4 5; do
  curl -s -b "$JAR_PLAY" -X POST "$API/api/v1/utiplay/pick-a-side/packs/$PACK_ID/questions" \
    -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
    -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
    -H "X-XSRF-TOKEN: $XSRF" \
    --data "{\"question_text\":\"Soal nomor $i\",\"option_a\":\"Jawaban A $i\",\"option_b\":\"Jawaban B $i\",\"correct_option\":\"$( [ $((i % 2)) -eq 1 ] && echo A || echo B )\",\"explanation\":\"Kunci $i\",\"difficulty\":1}" \
    -o "$TMP/question-$i.json" -w "q$i status=%{http_code} "
done
printf '\n'

step "12. publish (expect 200, status published)"
curl -s -b "$JAR_PLAY" -X POST "$API/api/v1/utiplay/pick-a-side/packs/$PACK_ID/publish" \
  -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -H "X-XSRF-TOKEN: $XSRF" --data '{}' \
  -o "$TMP/published.json" -w "status=%{http_code}\n"
python - "$TMP/published.json" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding='utf-8')).get('data', {})
print('status=%s active=%s published_at=%s can_edit=%s' % (
    data.get('status'), data.get('active_questions_count'), data.get('published_at'), data.get('can_edit')))
PY

step "13. owner pack detail (sees answer key)"
curl -s -b "$JAR_PLAY" -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  "$API/api/v1/utiplay/pick-a-side/packs/$PACK_ID" -o "$TMP/pack-owner.json" -w "status=%{http_code}\n"
python - "$TMP/pack-owner.json" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding='utf-8')).get('data', {})
questions = data.get('questions', [])
print('questions=%d first_key=%s' % (len(questions), questions[0].get('correct_option') if questions else None))
PY

step "14. guest public library while pack is private (expect hidden)"
curl -s -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  "$API/api/v1/utiplay/library?scope=public" -o "$TMP/library-private.json" -w "status=%{http_code}\n"
python - "$TMP/library-private.json" "$PACK_SLUG" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding='utf-8')).get('data', [])
match = [p for p in data if p.get('slug') == sys.argv[2]]
print('packs=%d match=%s' % (len(data), bool(match)))
PY

step "14b. owner sets visibility public"
curl -s -b "$JAR_PLAY" -X PUT "$API/api/v1/utiplay/pick-a-side/packs/$PACK_ID" \
  -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -H "X-XSRF-TOKEN: $XSRF" --data '{"visibility":"public"}' \
  -o "$TMP/visibility.json" -w "status=%{http_code}\n"
python - "$TMP/visibility.json" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding='utf-8')).get('data', {})
print('visibility=%s status=%s' % (data.get('visibility'), data.get('status')))
PY

step "14c. guest public library (expect pack visible, answer key hidden)"
curl -s -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  "$API/api/v1/utiplay/library?scope=public" -o "$TMP/library.json" -w "status=%{http_code}\n"
python - "$TMP/library.json" "$PACK_SLUG" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding='utf-8')).get('data', [])
match = [p for p in data if p.get('slug') == sys.argv[2]]
print('packs=%d match=%s status=%s' % (len(data), bool(match), match[0].get('status') if match else None))
PY

step "15. guest pack detail (expect 200, answer key hidden)"
curl -s -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  "$API/api/v1/utiplay/pick-a-side/packs/$PACK_ID" -o "$TMP/pack-guest.json" -w "status=%{http_code}\n"
python - "$TMP/pack-guest.json" <<'PY'
import json, sys
payload = json.load(open(sys.argv[1], encoding='utf-8'))
data = payload.get('data') or {}
questions = data.get('questions', [])
print('keys_hidden=%s explanations_hidden=%s questions=%d can_edit=%s' % (
    all('correct_option' not in q for q in questions),
    all('explanation' not in q for q in questions),
    len(questions), data.get('can_edit')))
PY

step "15b. guest tries to mutate (expect 419 CSRF / 401 unauthenticated)"
curl -s -X PUT "$API/api/v1/utiplay/pick-a-side/packs/$PACK_ID" \
  -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  --data '{"name":"Hijack"}' -o "$TMP/guest-mutate.json" -w "status=%{http_code}\n"
python - "$TMP/guest-mutate.json" <<'PY'
import json, sys
payload = json.load(open(sys.argv[1], encoding='utf-8'))
print('rejected=%s' % payload.get('message'))
PY

step "16. archive + restore"
curl -s -b "$JAR_PLAY" -X POST "$API/api/v1/utiplay/pick-a-side/packs/$PACK_ID/archive" \
  -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -H "X-XSRF-TOKEN: $XSRF" --data '{}' -o "$TMP/archived.json" -w "archive status=%{http_code}\n"
curl -s -b "$JAR_PLAY" -X POST "$API/api/v1/utiplay/pick-a-side/packs/$PACK_ID/restore" \
  -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -H "X-XSRF-TOKEN: $XSRF" --data '{}' -o "$TMP/restored.json" -w "restore status=%{http_code}\n"
python - "$TMP/archived.json" "$TMP/restored.json" <<'PY'
import json, sys
a = json.load(open(sys.argv[1], encoding='utf-8')).get('data', {})
r = json.load(open(sys.argv[2], encoding='utf-8')).get('data', {})
print('archived=%s restored=%s' % (a.get('status'), r.get('status')))
PY

step "17. my packs (owner)"
curl -s -b "$JAR_PLAY" -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "Accept: application/json" \
  "$API/api/v1/utiplay/my-packs?status=all" -o "$TMP/my-packs.json" -w "status=%{http_code}\n"
python - "$TMP/my-packs.json" "$PACK_SLUG" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding='utf-8')).get('data', [])
match = [p for p in data if p.get('slug') == sys.argv[2]]
print('my_packs=%d match=%s status=%s' % (len(data), bool(match), match[0].get('status') if match else None))
PY

printf '\nsmoke selesai\n'
