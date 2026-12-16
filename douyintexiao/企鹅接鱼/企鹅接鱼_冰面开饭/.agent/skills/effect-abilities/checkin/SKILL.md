---
name: checkin
abilities:
 - 打卡签到
description: 当玩法需要打卡、投稿统计或通关后才打卡时使用；先读取「打卡签到.md」了解 API 与调用时机。getCheckinData 只读取，不自动打卡；普通打卡默认在获取数据回调后显式调用 saveSubmission，通关打卡仅在本次正式录制完成当日全部挑战后调用，失败、超时、中断或试玩不调用。该 API 只准备投稿数据，不代表平台已确认打卡。一次性的局内状态不需要该能力。
api:
  api/Checkin.d.ts: [打卡签到]
---
