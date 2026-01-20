# Here are your Instructions
## 📌 Problem Statement

Campus placement systems today face critical challenges:

- Students prepare blindly without knowing exact company expectations  
- Resume‑based shortlisting creates bias and trust issues  
- No way to measure student confidence, capability, or readiness  
- Colleges lack real‑time insights into placement preparedness  
- Companies struggle to trust campus‑hired candidates  

As a result, placements become inefficient, unfair, and unpredictable for all stakeholders.

---

## 💡 Solution Overview

**Selectra** is an AI‑driven, multi‑stakeholder placement intelligence platform that connects **Students, TPOs, Companies, and Alumni** into a single transparent ecosystem.

It focuses on:
- Company‑aligned preparation instead of generic training  
- AI‑based readiness, confidence, and capability analysis  
- Explainable shortlisting instead of black‑box decisions  
- Continuous feedback loops to improve trust and outcomes  

Selectra transforms placements from **guess‑based** to **data‑driven**.

---

## ⭐ Main & Highlighting Features

### 🔥 Core Highlighting Features

- **Company DNA Engine**  
  Aligns student preparation with real company skill expectations.

- **Confidence vs Capability Gap Indicator**  
  AI‑based video mock interviews detect confidence mismatch and skill gaps.

- **Explainable AI Shortlisting**  
  Every selection or rejection is backed by clear reasoning.

- **Multi‑Login Ecosystem**  
  Dedicated dashboards for Students, TPOs, Companies, and Alumni.

- **Placement Trust Score**  
  Helps companies confidently trust campus‑hired candidates.

### 🚀 Supporting Features
- Resume parsing & skill extraction  
- Company‑wise readiness scoring  
- Skill gap heatmaps for colleges  
- Alumni‑verified skill validation  

---

## 🗂️ Project Folder Structure

## 🗂️ Project Folder Structure (Emergent Platform)

```bash
selectra/
│
├── .emergent/                  # Emergent platform configuration
│   ├── markers/                # Internal platform markers
│   └── emergent.yml            # Emergent app definition file
│
├── backend/                    # Backend (FastAPI – Emergent)
│   ├── server.py               # Backend entry point
│   ├── uploads/                # Uploaded resumes & files
│   ├── __pycache__/            # Python cache files
│   ├── requirements.txt        # Backend dependencies
│   └── .env                    # Backend environment variables
│
├── frontend/                   # Frontend (React – Emergent)
│   ├── src/                    # React source code
│   ├── public/                 # Static assets
│   ├── build/                  # Production build
│   ├── plugins/                # Emergent / UI plugins
│   ├── node_modules/           # Frontend dependencies
│   ├── package.json            # Frontend configuration
│   ├── craco.config.js         # Build & alias configuration
│   ├── tailwind.config.js      # Tailwind CSS setup
│   ├── postcss.config.js       # CSS processing config
│   └── components.json         # UI component definitions
│
├── tests/                      # Automated tests
│   ├── test_mock_interview.py  # AI mock interview tests
│   └── __init__.py
│
├── test_reports/pytest/        # Test result reports
│
├── summary.txt                 # Project summary (Emergent)
├── design_guidelines.json      # UI / UX design rules
├── test_result.md              # Test output documentation
├── README.md                   # Project documentation
├── .gitignore                  # Git ignore rules
└── yarn.lock                   # Dependency lock file

## ▶️ Instructions for Using Selectra

Selectra supports multiple user roles. Each role has a dedicated dashboard and workflow.

---

## 🎓 Student Flow

1. **Register / Login**
   - Sign up as a student using college email
   - Login to access the student dashboard

2. **Resume Upload**
   - Upload your resume (PDF format)
   - System automatically extracts skills, experience, and strengths

3. **Company Selection**
   - Choose target companies you are preparing for
   - View company‑specific skill expectations (Company DNA)

4. **Readiness & Gap Analysis**
   - View AI‑generated readiness score
   - Identify skill gaps and confidence gaps

5. **AI Mock Interview**
   - Attend AI‑based video mock interviews
   - Receive confidence vs capability analysis
   - Get personalized improvement suggestions

6. **Improvement Roadmap**
   - Follow AI‑recommended learning path
   - Track readiness improvement over time

---

## 🏫 TPO (Training & Placement Officer) Flow

1. **Login as TPO**
   - Secure login to TPO dashboard

2. **College Analytics Dashboard**
   - View overall student readiness statistics
   - Analyze department‑wise and skill‑wise gaps

3. **Placement Readiness Tracking**
   - Monitor placement‑ready student percentage
   - Identify students needing focused training

4. **Company Feedback Insights**
   - View post‑drive feedback from companies
   - Improve training strategy based on insights

---

## 🏢 Company Flow

1. **Login as Company**
   - Secure company dashboard access

2. **Job Role & Skill Definition**
   - Define required skills, confidence level, and role expectations
   - System creates a Company DNA profile

3. **Candidate Shortlisting**
   - View AI‑shortlisted candidates
   - Check readiness, confidence, and risk indicators

4. **Hiring Feedback**
   - Provide feedback after interviews
   - Improve platform trust and future recommendations

---

## 🎓 Alumni Flow

1. **Login as Alumni**
   - Alumni‑specific dashboard access

2. **Student Mentorship**
   - Review student profiles
   - Conduct mock interviews or mentorship sessions

3. **Skill Validation**
   - Validate student skills based on industry experience
   - Provide referrals and recommendations

---

## 🔐 Access Control

- Each user role sees **only their relevant dashboard**
- Data is securely isolated role‑wise
- All AI analysis results are transparent and explainable

---

---

## 🏁 Summary

Selectra ensures:
- Better prepared students  
- Trusted hiring for companies  
- Data‑driven insights for colleges  
- Active alumni participation  

Resulting in a **transparent, fair, and efficient placement ecosystem**.


