# 🚀 Deploy to Render.com

## Files Added for Deployment

| File | Purpose |
|------|---------|
| `package.json` (root) | Build & start scripts for Render |
| `render.yaml` | Render blueprint for one-click deploy |
| `.gitignore` (root) | Prevents node_modules/.env from being pushed |

## Step-by-Step Deployment

### 1. Push Code to GitHub

```bash
cd school-atten
git init
git add .
git commit -m "School Attendance System - Ready for deployment"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/school-atten.git
git push -u origin main
```

### 2. Deploy on Render.com

1. Go to [render.com](https://render.com) → Sign up / Log in
2. Click **"New +"** → **"Web Service"**
3. Connect your **GitHub** account and select the `school-atten` repository
4. Configure:
   - **Name**: `school-attendance` (or any name)
   - **Region**: Oregon (US West) or Singapore (closest to India)
   - **Branch**: `main`
   - **Runtime**: `Node`
   - **Build Command**: `npm run render-build`
   - **Start Command**: `npm start`
   - **Plan**: Free
5. Click **"Advanced"** → Add **Environment Variables**:

| Key | Value |
|-----|-------|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | `mongodb+srv://umeshrj:umesh@cluster0.zhkgxha.mongodb.net/school-attendance?retryWrites=true&w=majority&appName=Cluster0` |
| `JWT_SECRET` | `school_attendance_jwt_secret_key_2026` |
| `JWT_EXPIRE` | `7d` |

6. Click **"Create Web Service"**
7. Wait for build to complete (3-5 minutes)
8. Your app will be live at: `https://school-attendance-XXXX.onrender.com`

### 3. MongoDB Atlas - Whitelist Render IP

1. Go to [cloud.mongodb.com](https://cloud.mongodb.com)
2. Click **Network Access** → **+ Add IP Address**
3. Click **"ALLOW ACCESS FROM ANYWHERE"** (adds `0.0.0.0/0`)
4. Click **Confirm**

## How It Works

- **Build**: Render runs `npm run render-build` which installs all dependencies and builds the React frontend into `frontend/dist/`
- **Start**: Render runs `npm start` which starts `backend/server.js`
- **Production Mode**: `server.js` serves the React build files from `frontend/dist/` and handles all `/api/*` routes
- **API URLs**: Frontend uses `/api` (relative) in production instead of `http://localhost:5000/api`
