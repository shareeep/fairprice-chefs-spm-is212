# FairPrice Chefs - Project Management System

A clean, simplified authentication system with Supabase + Flask + React.

## 🚀 Quick Start

### Prerequisites

- Docker and Docker Compose installed
- Git
- For CI/Testing: Bun (frontend), Python 3.11+ (backend)

### 1. Clone and Setup

```bash
git clone <repository-url>
cd fairprice-chefs-spm-is212
```

### 2. **NEW** - Run Local CI Checks

Want to test your code before pushing? Check out our CI setup:

- **[Get Started with CI](ci/GET-STARTED.md)** - Simple guide for running local tests
- **[CI Pipeline Overview](ci/cipipeline.md)** - Full CI/CD roadmap and implementation plan

```bash
# Quick test (Windows)
cd ci
.\verify-local.ps1 all

# Quick test (Mac/Linux)
cd ci
./verify-local.sh all
```

### 2. Start the Application

```bash
# Development environment
docker-compose up --build


### 3. Access the API
- **API Base URL**: http://localhost:5000
- **API Documentation**: http://localhost:5000/api/docs
- **Health Check**: http://localhost:5000/health

### 4. Run Basic Tests
```bash
# Test basic functionality
python backend/test_basic.py

# Or run from container
docker exec flask-app python test_basic.py
```

## 📋 Features

### Core Functionality

- ✅ **Full CRUD Operations** for Projects
- ✅ **Role-Based Access Control** (Staff, Manager, HR/Admin)
- ✅ **Soft Delete** with 30-day retention period
- ✅ **Automatic member inclusion on task assignment**
- ✅ **Project Status Tracking** (active, completed, on_hold, cancelled)
- ✅ **Pagination Support**
- ✅ **Comprehensive Error Handling**

### Technical Features

- 🐳 **Docker Containerization**
- 🔒 **JWT-based Authentication** (header-based for development)
- 📊 **MongoDB Integration** with proper indexing
- 🧪 **Unit and Integration Tests**
- 📖 **OpenAPI Documentation**
- 🔄 **Hot Reload** in development
- 🏥 **Health Checks** and monitoring

## 🏗️ Architecture

```
backend/
├── app.py                 # Flask application factory
├── config.py              # Configuration management
├── requirements.txt       # Python dependencies
├── Dockerfile            # Container configuration
├── .env.example          # Environment variables template
├── models/
│   └── project.py        # Pydantic models and validation
├── routes/
│   └── projects.py       # API endpoints
├── services/
│   └── project_service.py # Business logic layer
├── middleware/
│   └── auth.py           # Authentication and authorization
├── utils/
│   └── db.py            # Database utilities
└── docs/
    ├── API_DOCUMENTATION.md
    ├── DOCKER_SETUP_GUIDE.md
    └── PROJECTS_IMPLEMENTATION_PLAN.md

docker-compose.yml         # Development environment
docker-compose.prod.yml    # Production environment
```

## 🔐 Authentication

The API uses header-based authentication for development:

```bash
# Headers for API requests
X-User-Id: 12345      # Numeric user ID
X-User-Role: manager  # staff | manager | hr
```

### User Roles and Permissions

| Role | Create Project | View Projects | Edit Own Projects | Edit All Projects | Delete Projects |
|------|---------------|---------------|-------------------|-------------------|----------------|
| **Staff** | ❌ | Own projects only | ❌ | ❌ | ❌ |
| **Manager** | ✅ | Own + member projects | ✅ | ❌ | Own projects only |
| **HR/Admin** | ✅ | All projects | ✅ | ✅ | All projects |

## 📚 API Endpoints

### Projects Management

- `POST /api/projects` - Create new project
- `GET /api/projects` - List projects (with pagination)
- `GET /api/projects/{id}` - Get single project
- `PUT /api/projects/{id}` - Update project
- `DELETE /api/projects/{id}` - Soft delete project
- `POST /api/projects/{id}/restore` - Restore deleted project (HR only)

### System

- `GET /health` - Health check endpoint

## 🧪 Testing

### Run Tests

```bash
# Run all tests
docker exec flask-app pytest

# Run with coverage
docker exec flask-app pytest --cov=.

# Run specific test file
docker exec flask-app pytest tests/test_projects.py
```

### Test Data

The application includes test fixtures with sample users:

- **Staff**: User ID 10001
- **Manager**: User ID 20001
- **HR/Admin**: User ID 30001

## 🐳 Docker Commands

### Development

```bash
# Start services
docker-compose up --build

# View logs
docker-compose logs -f flask-app

# Access container shell
docker exec -it flask-app bash

# Stop services
docker-compose down
```

### Production

```bash
# Start production services
docker-compose -f docker-compose.prod.yml up -d

# View production logs
docker-compose -f docker-compose logs -f

# Stop production services
docker-compose -f docker-compose.prod.yml down
```

### Database Management

```bash
# Access MongoDB shell
docker exec -it mongodb mongosh -u admin -p admin123 --authenticationDatabase admin

# Backup database
docker exec mongodb mongodump --out /backup --uri="mongodb://admin:admin123@localhost:27017"

# Copy backup to host
docker cp mongodb:/backup ./mongodb-backup
```

## 🔧 Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `FLASK_ENV` | development | Flask environment |
| `FLASK_DEBUG` | True | Enable debug mode |
| `MONGODB_URI` | mongodb://... | MongoDB connection string |
| `MONGODB_DB` | fairprice_db | Database name |
| `API_PORT` | 5000 | API port |
| `SECRET_KEY` | dev-secret | Flask secret key |
| `SOFT_DELETE_RETENTION_DAYS` | 30 | Days to keep deleted projects |

### MongoDB Indexes

The application automatically creates the following indexes:

- `projects.project_id` (unique)
- `projects.owner_id`
- `projects.members.user_id`
- `projects.deleted`
- `projects.permanent_deletion_date`
- `projects.status`

## 📖 Documentation

- **[API Documentation](backend/docs/API_DOCUMENTATION.md)** - Complete API reference with examples
- **[Docker Setup Guide](backend/docs/DOCKER_SETUP_GUIDE.md)** - Detailed Docker installation and usage
- **[Implementation Plan](backend/docs/PROJECTS_IMPLEMENTATION_PLAN.md)** - Technical specifications and design decisions

## 🏥 Health Checks

### Application Health

```bash
curl http://localhost:5000/health
```

Response:

```json
{
  "status": "ok",
  "service": "projects-api",
  "time": "2024-01-15T10:00:00Z"
}
```

### Database Health

```bash
docker exec mongodb mongosh --eval "db.adminCommand('ping')"
```

## 🔍 Monitoring and Logging

### Application Logs

```bash
# View Flask application logs
docker-compose logs -f flask-app

# View MongoDB logs
docker-compose logs -f mongodb
```

### Performance Monitoring

- Response times are logged for all API endpoints
- Database query performance can be monitored via MongoDB logs
- Health checks run every 30 seconds

## 🚀 Deployment

### Development Deployment

```bash
docker-compose up --build
```

### Production Deployment

1. Set environment variables in `.env` file
2. Use production Docker Compose file:

```bash
docker-compose -f docker-compose.prod.yml up -d
```

### Scaling

The production setup includes:

- Gunicorn with 4 workers
- Resource limits (1 CPU, 512MB RAM)
- Health checks for automatic restarts
- MongoDB with authentication

## 🛠️ Development

### Local Development Setup

```bash
# Install dependencies
pip install -r backend/requirements.txt

# Set environment variables
export PYTHONPATH=./backend
export MONGODB_URI="your-mongodb-uri"

# Run development server
python backend/app.py
```

### Code Quality

```bash
# Run tests
pytest

# Check code coverage
pytest --cov=. --cov-report=html

# Format code
black .

# Lint code
flake8 .
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

This project is part of the IS212 Software Project Management course at Singapore Management University.

## 🆘 Troubleshooting

### Common Issues

**Port 5000 already in use:**

```bash
# Find process using port
netstat -ano | findstr :5000

# Kill the process
taskkill /PID <PID> /F
```

**MongoDB connection failed:**

- Ensure MongoDB container is running: `docker ps`
- Check connection string in environment variables
- Verify network connectivity: `docker network ls`

**Permission denied errors:**

- Ensure Docker is running as administrator
- Check file permissions in the project directory

**Container won't start:**

```bash
# View detailed logs
docker-compose logs flask-app

# Rebuild without cache
docker-compose build --no-cache
```

### Getting Help

1. Check the [Docker Setup Guide](backend/docs/DOCKER_SETUP_GUIDE.md)
2. Review [API Documentation](backend/docs/API_DOCUMENTATION.md)
3. Check container logs: `docker-compose logs`
4. Verify environment variables in `docker-compose.yml`

## 📞 Support

For questions or issues related to this project, please refer to the course materials or consult with your instructors.
