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

- Node.js 20.16+
- npm
- MongoDB Atlas account or a MongoDB instance
- Groq API key
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/OMPRAKASHKARRI/intellina-mern.git

cd intellina-mern
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install
```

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
npm install
```

### 6. Configure Frontend Environment Variables

Create a `.env` file inside the frontend directory.

```env
VITE_API_URL=http://localhost:5000
```

Use the API URL format expected by the frontend API configuration.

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

## ☁️ Deployment

The planned deployment architecture is:

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |
| AI Services | Groq API |

Production deployment requires configuring the appropriate environment variables, frontend API URL, backend CORS settings, database network access, and document storage.

The backend requires Node.js 20.16+ (22.3+ is recommended). Configure the Render service to use a supported Node.js version and install the backend dependencies from `backend/package-lock.json` when deploying.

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
