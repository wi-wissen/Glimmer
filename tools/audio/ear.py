"""Let Gemini listen to an audio file and answer a question (JSON).
Usage: python3 ear.py file.mp3 "question"
"""
import base64, json, sys
import requests

f, q = sys.argv[1], sys.argv[2]
body = {"model": "google/gemini-3.8-flash", "response_format": {"type": "json_object"},
        "messages": [{"role": "user", "content": [
            {"type": "text", "text": q},
            {"type": "input_audio", "input_audio": {"data": base64.b64encode(open(f, "rb").read()).decode(), "format": "mp3"}}]}]}
r = requests.post("https://openrouter.ai/api/v1/chat/completions", json=body, headers={"Authorization": "Bearer dummy"}, timeout=300)
try:
    print(json.dumps({"file": f, **json.loads(r.json()["choices"][0]["message"]["content"].strip("`").removeprefix("json"))}, ensure_ascii=False))
except Exception as e:
    print(f, "ERROR", r.status_code, r.text[:300])
