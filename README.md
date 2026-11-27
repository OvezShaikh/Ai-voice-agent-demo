# SolarAI Voice Agent Demo

A static, browser-based prototype for demonstrating a solar sales voice assistant.

## Deploy to Vercel
1. Create a new GitHub repository and upload `index.html` and `vercel.json` (or import this folder through Vercel if your account supports it).
2. In Vercel, choose **Add New → Project**, import the repository, and deploy.
3. Framework preset: **Other**. Build command: leave blank. Output directory: `.`.

## Demo behaviour
- Uses browser Web Speech API for speech recognition (Chrome desktop is recommended) and speech synthesis.
- Includes sample conversational logic for solar FAQs, lead qualification and meeting requests.
- No backend, CRM integration, external AI model, or outbound telephony is connected.
- Replace sample responses and connect authenticated server-side APIs before presenting as a production AI agent.

Serve over HTTPS (Vercel provides this) and allow microphone access in the browser.
