# MessageVersionControl

Keeps deleted messages in the chat and shows earlier versions of edited ones. A log lists all of them.

The log has only messages Wailscord received while it was open. It stays on this device. Files of deleted messages are not saved, and Discord removes them soon after.

Right-click a channel and choose Message Log, or open it in the settings.

AI agents can use the tools `list_deleted` and `list_edited`.

Based on [MessageLogger](https://github.com/Vendicated/Vencord/tree/main/src/plugins/messageLogger) from Vencord by rushii, Ven, AutumnVN, Nickyux and Kyuuhachi, and [MessageLoggerEnhanced](https://github.com/Equicord/Equicord/tree/main/src/equicordplugins/messageLoggerEnhanced) from Equicord by Aria and keircn.
