# Syllabloom REST API

Base URL: `/api` (e.g. `http://localhost:5000/api`). JSON in/out. Auth: `Authorization: Bearer <token>` on everything except register/login and `/health`.
Errors: `{ "success": false, "message": "…", "details"?: [...] }` with a meaningful status (400 validation, 401 auth, 404 not found/not yours, 409 duplicate/conflict, 413 too large, 422 unreadable document, 429 rate limited, 502 AI failure).

| Method & path | Purpose | Body / query |
|---|---|---|
| GET `/health` | Liveness + DB state (no auth, outside `/api`) | – |
| POST `/auth/register` | Create account → `{token, user}` | `name, email, password(≥8)` |
| POST `/auth/login` | Log in → `{token, user}` | `email, password` |
| GET `/auth/me` | Current user | – |
| PATCH `/auth/me` | Rename / change password (returns new token) | `name?, currentPassword?, newPassword?` |
| POST `/auth/logout` | Invalidate all tokens of the user | – |
| POST `/documents` | Upload (multipart: `category`, optional `topicMapId`, then `file`) → 201 `{document}` with `status: processing` | PDF/TXT ≤ `MAX_UPLOAD_MB` |
| GET `/documents` | List (`?category=syllabus\|study_material\|past_paper`) | – |
| GET `/documents/:id` | Metadata (status, pageCount, chunkCount, error) | – |
| POST `/documents/:id/reprocess` | Retry processing | – |
| DELETE `/documents/:id` | Delete file, chunks (and topic map/analysis for a syllabus) | – |
| GET `/topic-maps` · GET `/topic-maps/:id` | Subjects and their `topics:[{name, subtopics[]}]` | – |
| POST `/topic-maps/generate` | (Re)generate from a syllabus document | `documentId` |
| DELETE `/topic-maps/:id` | Delete | – |
| POST `/past-papers/analyze` | Extract questions, map topics, compute weightage | `topicMapId, documentIds?` |
| GET `/past-papers` · `/past-papers/:id` | Analyses (`basis: marks\|frequency`, `topicStats`, `unitStats`, `questions`) | `?topicMapId` |
| POST `/tutor/ask` | RAG answer with `sources` and `insufficientContext` | `question, conversationId?, topicMapId?, documentIds?` |
| GET `/tutor/conversations` · `/:id` · DELETE `/:id` | Conversation history | – |
| POST `/quizzes/generate` | Create quiz (answers hidden) | `topicMapId, topics[], difficulty, numQuestions(1–20), questionType` |
| GET `/quizzes` · `/quizzes/:id` | History / take a quiz | – |
| POST `/quizzes/:id/submit` | Grade → `{attempt, gapReportId}` | `answers:[{questionId, selectedIndex?, text?}]` |
| GET `/quizzes/attempts` · `/quizzes/attempts/:id` | Attempt history / full results | – |
| GET `/gap-reports` · `/gap-reports/:id` | Per-attempt gap reports with recommendations | – |
| GET `/gap-reports/cumulative` | Cumulative topic performance across attempts | `?topicMapId` |
| POST `/revision-plans/generate` | Prioritised schedule | `topicMapId, days(1–30), hoursPerDay` |
| GET `/revision-plans` · `/:id` · DELETE `/:id` | Plans with progress | – |
| PATCH `/revision-plans/:id/tasks/:taskId` | Mark task done/undone | `completed` |
| GET `/analytics/dashboard` | Totals, averages, topic lists, trend, revision progress, weightage | – |
| GET `/analytics/topic-performance` · `/analytics/weightage` | Chart data | `?topicMapId` |

Thresholds: weak < 50 %, medium 50–79 %, strong ≥ 80 %.

For `/tutor/ask`, omitting `topicMapId` on a continuing conversation retains its existing subject filter; send `topicMapId: null` to search across all subjects.
