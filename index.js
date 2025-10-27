import axios from "axios";

export default async function handler(req, res) {
  try {
    const {
      TELEGRAM_BOT_TOKEN,
      TELEGRAM_CHAT_ID,
      JIRA_BASE_URL,
      JIRA_EMAIL,
      JIRA_API_TOKEN,
      JIRA_PROJECT_KEY,
      JIRA_VERSION_NAME
    } = process.env;

    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
      throw new Error("❌ Не указаны TELEGRAM_* переменные окружения");
    }

    // Получаем задачи из Jira
    const response = await axios.post(
      `${JIRA_BASE_URL}/rest/api/3/search`,
      {
        jql: `project = ${JIRA_PROJECT_KEY} AND fixVersion = "${JIRA_VERSION_NAME}"`,
        fields: ["key", "summary", "status", "issuetype", "created", "updated"]
      },
      {
        auth: { username: JIRA_EMAIL, password: JIRA_API_TOKEN },
        headers: { "Accept": "application/json" }
      }
    );

    const issues = response.data.issues;
    if (!issues.length) {
      return res.status(200).json({ message: "Нет задач для этого релиза" });
    }

    // Формируем Release Notes
    const releaseInfo = issues
      .map(
        (i) =>
          `• [${i.key}] ${i.fields.summary} (${i.fields.status.name}) — ${i.fields.issuetype.name}`
      )
      .join("\n");

    const message = `🚀 *Release ${JIRA_VERSION_NAME}* выкатился!\n\n${releaseInfo}`;

    // Отправляем уведомление в Telegram
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      chat_id: TELEGRAM_CHAT_ID,
      text: message,
      parse_mode: "Markdown"
    });

    res.status(200).json({ success: true, message: "Release info sent to Telegram!" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
}
