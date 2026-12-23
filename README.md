# Syllabloom – AI-Powered Diagnostic Study Assistant

An intelligent learning platform that helps students understand their syllabus, analyze previous question papers, identify learning gaps, and prepare effectively through AI-powered study assistance, quizzes, and personalized revision plans.

## 🚀 Overview

**Syllabloom** is an AI-powered diagnostic study assistant designed to make academic preparation more structured, personalized, and effective.

It combines Large Language Models (LLMs), Retrieval-Augmented Generation (RAG), document processing, and performance analytics to help students understand what to study, identify areas that need improvement, and plan their preparation.

Instead of providing generic AI responses, Syllabloom uses uploaded study materials to generate context-aware answers and personalized learning recommendations.

## ✨ Key Features

### 1. User Authentication
- Secure user registration and login.
- JWT-based authentication.
- Password hashing using bcrypt.
- Protected routes and user-specific data access.

### 2. Intelligent Document Processing
- Upload syllabus documents, study materials, and previous question papers.
- Supports PDF and TXT documents.
- Extracts and processes document content.
- Splits content into smaller chunks for efficient retrieval.
- Stores processed information for AI-powered analysis.

### 3. AI-Powered Topic Mapping
- Analyzes uploaded syllabus documents.
- Automatically identifies units, topics, and subtopics.
- Organizes syllabus content into a structured topic map.
- Provides students with a clear learning roadmap.

### 4. Previous Question Paper Analysis
- Analyzes uploaded previous question papers.
- Identifies questions and maps them to relevant syllabus topics.
- Estimates topic frequency and importance.
- Helps students prioritize their exam preparation.

### 5. RAG-Based AI Study Assistant
- Uses Retrieval-Augmented Generation (RAG).
- Retrieves relevant information from uploaded study materials.
- Generates context-aware answers using Groq LLMs.
- Provides source references to support generated answers.
- Reduces reliance on generic, unrelated AI responses.

### 6. AI-Powered Quiz Generation
- Generates quizzes based on uploaded learning materials.
- Supports multiple-choice and short-answer questions.
- Evaluates student responses.
- Tracks quiz performance.

### 7. Learning Gap Analysis
- Evaluates student performance to identify knowledge gaps.
- Categorizes topics based on performance:
  - **Weak:** Below 50%
  - **Medium:** 50%–79%
  - **Strong:** 80% and above
- Helps students understand which topics require additional attention.

### 8. Adaptive Revision Planner
- Generates personalized revision recommendations.
- Prioritizes weaker topics.
- Helps students organize their preparation based on performance.

### 9. Performance Dashboard
- Displays learning progress and performance insights.
- Tracks quiz results and topic-level progress.
- Provides a centralized view of the student's preparation.

### 10. DBMS Demo Workspace
- Includes a shared DBMS syllabus, study guide, and practice paper for authenticated users.
- Builds a private, predefined DBMS topic map when a user selects **Explore DBMS**. After activation, AI Tutor searches the sample study material both in **All subjects** and when the demo DBMS subject is selected, while unrelated subjects remain isolated.
- Keeps demo documents read-only and isolates each user's conversations, quizzes, attempts, and learning analytics.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Tailwind CSS, Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| AI / LLM | Groq API |
| AI Architecture | Retrieval-Augmented Generation (RAG) |
| Authentication | JWT, bcrypt |
| Document Processing | PDF and TXT text extraction |
| Data Retrieval | Text chunking, embeddings, cosine similarity |
| Deployment | Vercel, Render |
| Version Control | Git, GitHub |

## 🏗️ System Architecture

Syllabloom follows a client-server architecture with an AI-powered document retrieval pipeline.

```text
                  STUDENT
                     |
                     v
             REACT FRONTEND
                     |
                REST APIs
                     |
                     v
             EXPRESS BACKEND
                     |
          +----------+----------+
          |          |          |
          v          v          v
      MongoDB     Document    JWT
      Database    Processing  Auth
                     |
                     v
                Text Chunking
                     |
                     v
              Embedding Generation
                     |
                     v
              Similarity Search
                     |
                     v
              Relevant Context
                     |
                     v
                  GROQ LLM
                     |
                     v
             AI-Generated Response
                     |
                     v
               REACT FRONTEND
```

## 🧠 How RAG Works in Syllabloom

The AI Study Assistant uses Retrieval-Augmented Generation to generate answers grounded in the student's uploaded materials.

**Step 1 – Document Upload**

Students upload their study materials in PDF or TXT format.

**Step 2 – Text Extraction**

The backend extracts readable text from the uploaded documents.

**Step 3 – Text Chunking**

Extracted content is divided into smaller chunks to make retrieval more efficient.

**Step 4 – Embedding Generation**

The system generates vector representations of document chunks.

**Step 5 – Similarity Search**

When a student asks a question, the system retrieves relevant chunks using cosine similarity.

**Step 6 – Context-Aware Answer Generation**

The retrieved content is passed to the Groq LLM as context to generate a relevant answer.

**Step 7 – Response Delivery**

The generated response and available source references are returned to the frontend.

## 📁 Project Structure

The project is organized into separate frontend and backend applications.

```text
intellina-mern/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── hooks/
│   │   └── ...
│   ├── public/
│   ├── package.json
│   └── ...
│
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── models/
│   │   ├── middleware/
│   │   ├── services/
│   │   └── ...
│   ├── package.json
│   └── ...
│
├── .gitignore
└── README.md
```

*Note: This is a high-level representation. The actual folder structure may contain additional modules and files.*

## ⚙️ Installation and Setup

### Prerequisites

Make sure you have the following installed:

- Node.js 24 LTS (recommended; Node.js 22.13+ on the 22.x line is also supported)
- npm
- MongoDB Atlas account or a MongoDB instance
- Groq API key
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/OMPRAKASHKARRI/Diagnostic-AI-Study-Assistant.git syllabloom

cd syllabloom/intellina-mern
```

### 2. Install Backend Dependencies

```bash
cd backend
ONNXRUNTIME_NODE_INSTALL=skip npm ci
```

The embedding service uses the CPU execution provider. The ONNX install flag skips downloading optional accelerator binaries; the CPU runtime ships in the package. In PowerShell use `$env:ONNXRUNTIME_NODE_INSTALL = "skip"` before running `npm ci`.

### 3. Configure Backend Environment Variables

Create a `.env` file inside the backend directory.

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=your_supported_groq_model
CLIENT_ORIGIN=http://localhost:5173
```

Use the exact environment variable names expected by the backend configuration.

### 4. Start the Backend

Run the backend using the start script defined in its `package.json`.

```bash
npm start
```

### 5. Install Frontend Dependencies

Open another terminal:

```bash
cd frontend
npm ci
```

### 6. Configure Frontend Environment Variables

Create a `.env` file inside the frontend directory.

```env
VITE_API_URL=
```

Leave this empty for local development: the Vite proxy forwards /api to http://localhost:5000. If you use a direct backend URL instead, include the /api suffix.

### 7. Start the Frontend

```bash
npm run dev
```

The frontend will typically be available at:

```text
http://localhost:5173
```

The backend will typically run at:

```text
http://localhost:5000
```

## 🔐 Security Considerations

- Passwords are hashed before being stored.
- JWT authentication protects secured API endpoints.
- User-specific resources should be accessible only to their owners.
- Environment variables are used for sensitive configuration.
- API keys and database credentials must never be committed to GitHub.
- Uploaded documents and their associated data should be handled securely.
- Shared demo PDFs are served only through authenticated API routes; keep `backend/assets/demo` inside the deployed backend package.

## ☁️ Deployment

The planned deployment architecture is:

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |
| AI Services | Groq API |

Production deployment requires configuring the appropriate environment variables, frontend API URL, backend CORS settings, database network access, and document storage.

Use Node.js 24 LTS on both Render and Vercel. The minimum supported runtime is stated in the package engines: Node.js 22.13+ on the 22.x line or Node.js 24+. Install dependencies using `npm ci` to honor the committed lockfiles.

Set the Vercel root directory to `intellina-mern/frontend`, build command `npm run build`, output directory `dist`, and production `VITE_API_URL=https://diagnostic-ai-study-assistant.onrender.com/api` (adjust if the backend domain changes). Set the Render root directory to `intellina-mern/backend`, build command `npm ci --omit=dev`, and start command `npm start`. Set `ONNXRUNTIME_NODE_INSTALL=skip` in Render before the build to avoid unnecessary accelerator downloads. Use `/health` for the backend health check. Set `NODE_ENV=production`, `CLIENT_ORIGIN=https://diagnostic-ai-study-assistant.vercel.app` (or the actual HTTPS frontend origin), and the private `MONGODB_URI`, `JWT_SECRET`, and `GROQ_API_KEY` in Render. Use the actual configured Groq model and keep the embedding provider/model consistent with stored vectors.

**Document persistence:** local file storage on an ephemeral Render filesystem is not durable. Configure a persistent volume with `STORAGE_DIR` pointing to its mounted path, or use private S3-compatible storage with `STORAGE_PROVIDER=s3`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_ENDPOINT` when required by your provider. Existing files are not automatically migrated when storage providers change; preserve or copy existing object keys before switching, or re-upload missing files. Never expose credentials in frontend environment variables.

**Demo workspace initialization:** `DEMO_WORKSPACE_ENABLED` defaults to `true`; set it to `false` to disable the demo API and dashboard card. After the API begins listening and connects to MongoDB, it asynchronously seeds three shared DBMS document records using the existing PDF extraction service. Only the study material needs embeddings for retrieval; the syllabus uses a predefined map, and the past paper uses extracted text. Legacy sample documents stuck in Processing are recovered automatically, without deleting existing documents or user learning data. Active seed leases prevent another backend instance from claiming an in-progress resource; expired leases are retried automatically. Background retries back off up to five minutes if initialization fails. The predefined DBMS topic map is created per user only after activation and does not call Groq. Seed progress (including a final per-pass ready/deferred/failed count) and errors are logged and do not stop normal API startup; check the authenticated Document Library for resource status. MongoDB must permit collection/index creation and writes for the backend's database user. Include `backend/assets/demo/*.pdf` in every deployment artifact; no demo documents need to be copied into per-user upload storage or public web hosting.

Local test accounts can use the dashboard's **Explore DBMS** card or browse **Document Library → Sample Resources** to download the PDFs. Shared records are read-only; sample material is included in retrieval and paper analysis only for an activated DBMS topic map.

**Pre-release verification:** run backend tests against an isolated test database (the integration suite drops that database), and test login, document processing, subject-scoped AI tutoring, quizzes, and revision persistence locally before deploying dependency upgrades. Run the frontend production build with the real HTTPS API origin. Never point `MONGODB_URI_TEST` at a production database.

## 🎯 Project Goals

Syllabloom aims to:

- Make syllabus understanding easier.
- Reduce manual effort in analyzing previous question papers.
- Provide personalized AI-powered learning assistance.
- Identify knowledge gaps through performance analysis.
- Improve revision planning through data-driven recommendations.

## 🔮 Future Improvements

Potential areas for further development include:

- Advanced learning analytics.
- More detailed topic-level performance insights.
- Improved document parsing and retrieval accuracy.
- Support for additional document formats.
- Enhanced revision scheduling.
- More comprehensive test coverage and production monitoring.

## 👨‍💻 Author

**Om Prakash Karri**

- GitHub: [OMPRAKASHKARRI](https://github.com/OMPRAKASHKARRI)
- LinkedIn: [Om Prakash Karri](https://www.linkedin.com/in/omprakash-karri/)

## 📄 License

This project is developed for educational and learning purposes. Add a license file if you intend to distribute the project under a specific open-source license.
