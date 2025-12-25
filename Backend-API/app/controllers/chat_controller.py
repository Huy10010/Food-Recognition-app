import requests
from flask import current_app

def chat_with_ai(message):
    try:
        bot_id = current_app.config.get("COZE_BOT_ID")
        api_key = current_app.config.get("COZE_API_KEY")

        url = "https://api.coze.com/open_api/v2/chat"

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json"
        }

        payload = {
            "bot_id": bot_id,
            "user": "food_app_user",
            "query": message,
            "stream": False
        }

        response = requests.post(url, headers=headers, json=payload, timeout=30)
        data = response.json()

        print("COZE RAW RESPONSE:", data)

        if data.get("code") != 0:
            return f"AI error: {data.get('msg')}"

        for msg in data.get("messages", []):
            if msg.get("role") == "assistant" and msg.get("type") == "answer":
                return msg.get("content")

        return "AI did not return an answer."

    except Exception as e:
        return f"Chat error: {str(e)}"
