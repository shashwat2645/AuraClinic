# 🏥 AuraClinic – Healthcare Appointment & Follow-up Manager

AuraClinic is a modern AI-powered healthcare appointment management platform that streamlines appointment booking, doctor scheduling, patient follow-ups, and healthcare communication.

The platform provides separate portals for **Patients**, **Doctors**, and **Administrators**, integrates **Google Gemini AI** for intelligent medical summaries, **Google Calendar** for appointment synchronization, and **Email Notifications** for reminders and updates.

---

# ✨ Features

## 👨‍⚕️ Patient Portal

- Secure Registration & Login
- Search Doctors by Specialization
- View Doctor Availability
- Book Appointments
- Cancel or Reschedule Appointments
- Submit Symptoms Before Appointment
- View Appointment History
- Receive Email Notifications
- Google Calendar Integration
- Medication Reminder Notifications
- AI Generated Visit Summary

---

## 🩺 Doctor Portal

- Secure Login
- View Today's Schedule
- View Upcoming Appointments
- Patient Medical History
- AI Generated Pre-Visit Symptom Summary
- Add Clinical Notes
- Generate Prescription
- Generate Patient-Friendly Visit Summary using Gemini AI
- Manage Working Hours
- View Calendar

---

## 👨‍💼 Admin Portal

- Dashboard
- Doctor Management
- Manage Specializations
- Configure Working Hours
- Configure Slot Duration
- Manage Doctor Leave
- User Management
- Appointment Monitoring
- Analytics Dashboard

---

# 🤖 AI Features

Google Gemini AI powers multiple intelligent healthcare workflows.

### Pre-Visit Summary

Patients submit symptoms before confirming an appointment.

Gemini AI generates:

- Urgency Level
- Chief Complaint
- Possible Causes
- Suggested Questions for Doctor

---

### Post-Visit Summary

Doctors submit clinical notes.

Gemini AI converts them into:

- Patient-Friendly Explanation
- Medication Schedule
- Precautions
- Follow-up Instructions

---

# 📅 Google Calendar Integration

Automatically:

- Create Calendar Events
- Update Events
- Delete Events
- Sync Appointment Time
- Invite Patient & Doctor

---

# 📧 Email Notifications

Automatic emails for

- Appointment Confirmation
- Appointment Cancellation
- Appointment Reminder
- Doctor Leave Notification
- Medication Reminder
- Follow-up Reminder

---

# 💊 Medication Reminder System

Automatically schedules reminders based on:

- Medicine Name
- Frequency
- Duration
- Time of Day

Background workers trigger reminder emails automatically.

---

# 🔒 Authentication

- JWT Authentication
- Refresh Tokens
- Role-Based Authorization
- Password Hashing
- Protected Routes

---

# 🚀 Tech Stack

## Frontend

- Next.js 15
- React 19
- TypeScript
- Tailwind CSS
- Shadcn UI
- React Hook Form
- TanStack Query
- Axios
- Zod

---

## Backend

- FastAPI
- Python 3.12
- SQLAlchemy 2.0
- Alembic
- Pydantic v2
- Uvicorn

---

## Database

- PostgreSQL

---

## Authentication

- JWT
- Refresh Tokens
- Passlib (bcrypt)

---

## AI

- Google Gemini API
- Google AI Studio

---

## Background Jobs

- Celery
- Redis

---

## Email

- FastAPI-Mail
- SMTP

---

## Calendar

- Google Calendar API
- OAuth2

---

# 📁 Project Structure

```
AuraClinic/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── auth/
│   │   ├── calendar/
│   │   ├── config/
│   │   ├── core/
│   │   ├── db/
│   │   ├── dependencies/
│   │   ├── emails/
│   │   ├── gemini/
│   │   ├── jobs/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── prompts/
│   │   ├── repositories/
│   │   ├── routers/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── utils/
│   │   └── main.py
│   │
│   ├── alembic/
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── public/
│   ├── styles/
│   └── package.json
│
└── README.md
```

---

# ⚙️ Installation

## Clone Repository

```bash
git clone https://github.com/yourusername/AuraClinic.git

cd AuraClinic
```

---

# Backend Setup

## Create Virtual Environment

```bash
python -m venv venv
```

Activate

### Windows

```bash
venv\Scripts\activate
```

### Linux / macOS

```bash
source venv/bin/activate
```

---

## Install Dependencies

```bash
pip install -r requirements.txt
```

---

## Configure Environment Variables

Create

```
backend/.env
```

using

```
backend/.env.example
```

---

## Database Migration

```bash
alembic upgrade head
```

---

## Run Backend

```bash
uvicorn app.main:app --reload
```

Backend runs at

```
http://localhost:8000
```

Swagger Docs

```
http://localhost:8000/docs
```

ReDoc

```
http://localhost:8000/redoc
```

---

# Frontend Setup

```bash
cd frontend

npm install

npm run dev
```

Frontend runs at

```
http://localhost:3000
```

---

# Database Design

Main Tables

- Users
- Patients
- Doctors
- Appointments
- Symptoms
- Doctor Leaves
- Prescriptions
- Medications
- Medication Reminders
- Notifications
- Calendar Events
- Email Logs
- AI Visit Summaries
- Refresh Tokens
- Audit Logs

---

# REST API

## Authentication

```
POST /api/v1/auth/register

POST /api/v1/auth/login

POST /api/v1/auth/refresh
```

---

## Patient

```
GET /api/v1/patients/profile

GET /api/v1/doctors

POST /api/v1/appointments

GET /api/v1/appointments/history
```

---

## Doctor

```
GET /api/v1/doctor/appointments

POST /api/v1/doctor/notes

POST /api/v1/doctor/prescription
```

---

## Admin

```
POST /api/v1/admin/doctors

PUT /api/v1/admin/doctors/{id}

DELETE /api/v1/admin/doctors/{id}

POST /api/v1/admin/leaves
```

---

# AI Prompts

## Pre-Visit

```
Analyze these symptoms and return:

Urgency Level

Chief Complaint

Possible Causes

Three Suggested Questions

Return JSON only.
```

---

## Post-Visit

```
Convert these clinical notes into

Patient Friendly Summary

Medication Schedule

Precautions

Follow-up Instructions

Return JSON only.
```

---

# Deployment

## Frontend

Deploy on

- Vercel

---

## Backend

Deploy on

- Render

---

## Database

- Neon PostgreSQL

---

## Redis

- Upstash Redis

---

# Security

- JWT Authentication
- Password Hashing
- Role Based Authorization
- SQL Injection Protection
- Input Validation
- CORS
- Rate Limiting
- Secure Password Storage
- Environment Variables
- OAuth2

---

# Future Improvements

- Video Consultation
- Online Payments
- Medical Report Upload
- AI Chat Assistant
- Voice Symptom Analysis
- SMS Notifications
- Multi-language Support
- Wearable Device Integration

---

# Author

**Shashwat Singh**

Healthcare Appointment & Follow-up Manager

Built using **FastAPI**, **Next.js**, **PostgreSQL**, **Google Gemini AI**, and **Google Calendar API**.
