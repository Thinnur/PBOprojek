# TaskFlow Pro

Platform manajemen tugas tingkat perusahaan yang skalabel, aman, dan intuitif untuk profesional dan tim.

## 🚀 Visi & Tujuan

**Visi**: Menjadi platform manajemen tugas pilihan bagi para profesional dan tim yang mengutamakan efisiensi, kolaborasi, dan integrasi alur kerja yang mulus.

**Tujuan Utama**:
- **MVP**: Aplikasi web inti dengan fungsionalitas manajemen tugas individu dan kolaborasi tim dasar
- **Jangka Panjang**: Ekosistem produktivitas lengkap dengan aplikasi seluler, integrasi pihak ketiga, dan fitur analitik canggih

## 🏗️ Arsitektur

TaskFlow Pro menggunakan arsitektur microservices dengan teknologi modern:

### Frontend
- **Framework**: React 18 dengan TypeScript
- **State Management**: Redux Toolkit
- **Styling**: Tailwind CSS
- **UI Components**: Headless UI + Radix UI
- **Build Tool**: Vite

### Backend (Microservices)
- **API Gateway**: Express.js dengan rate limiting dan CORS
- **Auth Service**: Node.js + JWT + OAuth
- **Task Service**: Node.js + PostgreSQL
- **Notification Service**: Node.js + Redis + WebSocket
- **File Service**: Node.js + AWS S3

### Database
- **Primary**: PostgreSQL (users, tasks, projects)
- **Cache**: Redis (sessions, notifications)
- **File Storage**: AWS S3

### DevOps
- **Containerization**: Docker
- **Orchestration**: Docker Compose (dev) / Kubernetes (prod)
- **CI/CD**: GitHub Actions
- **Monitoring**: Prometheus + Grafana

## 📁 Struktur Proyek

```
taskflow-pro/
├── frontend/                 # React frontend application
├── backend/                  # Microservices backend
│   ├── api-gateway/         # API Gateway service
│   ├── auth-service/        # Authentication service
│   ├── task-service/        # Task management service
│   ├── notification-service/ # Notification service
│   └── file-service/        # File upload service
├── shared/                  # Shared utilities and types
├── docker/                  # Docker configurations
├── docs/                    # Documentation
└── scripts/                 # Development scripts
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Docker & Docker Compose
- PostgreSQL 14+
- Redis 6+

### Development Setup

1. **Clone repository**
```bash
git clone <repository-url>
cd taskflow-pro
```

2. **Start services with Docker**
```bash
docker-compose up -d
```

3. **Install dependencies**
```bash
# Frontend
cd frontend && npm install

# Backend services
cd ../backend/api-gateway && npm install
cd ../auth-service && npm install
cd ../task-service && npm install
cd ../notification-service && npm install
cd ../file-service && npm install
```

4. **Start development servers**
```bash
# Frontend (port 3000)
cd frontend && npm run dev

# Backend services
cd backend/api-gateway && npm run dev
cd ../auth-service && npm run dev
cd ../task-service && npm run dev
cd ../notification-service && npm run dev
cd ../file-service && npm run dev
```

5. **Access the application**
- Frontend: http://localhost:3000
- API Gateway: http://localhost:8000
- API Documentation: http://localhost:8000/api-docs

## 📋 Fitur

### MVP Features
- ✅ User authentication (Email/Password, OAuth)
- ✅ Task CRUD operations
- ✅ Project organization
- ✅ Team collaboration
- ✅ Real-time notifications
- ✅ File attachments
- ✅ Responsive design

### Planned Features
- 🔄 Recurring tasks
- 🔄 Subtasks
- 🔄 Advanced analytics
- 🔄 Calendar integration
- 🔄 Mobile app

## 🔧 Development

### Code Style
- **Frontend**: ESLint + Prettier
- **Backend**: ESLint + Prettier
- **TypeScript**: Strict mode enabled

### Testing
- **Frontend**: Jest + React Testing Library
- **Backend**: Jest + Supertest
- **E2E**: Playwright

### Database Migrations
```bash
cd backend/task-service
npm run migrate:generate
npm run migrate:run
```

## 📚 API Documentation

API documentation is available at `/api-docs` when running the API Gateway service.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Contact: support@taskflowpro.com