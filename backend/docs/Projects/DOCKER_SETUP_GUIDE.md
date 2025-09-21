# Docker Setup and Installation Guide

## Table of Contents
1. [Installing Docker on Windows](#installing-docker-on-windows)
2. [Project Docker Architecture](#project-docker-architecture)
3. [Running the Application](#running-the-application)
4. [Docker Commands Reference](#docker-commands-reference)
5. [Troubleshooting](#troubleshooting)

## Installing Docker on Windows

### Prerequisites
- Windows 10 64-bit: Pro, Enterprise, or Education (Build 19041 or higher)
- OR Windows 11 64-bit
- Enable WSL 2 feature
- 4GB system RAM minimum

### Step 1: Enable WSL 2
1. Open PowerShell as Administrator
2. Run the following commands:
```powershell
# Enable WSL
dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart

# Enable Virtual Machine Platform
dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart

# Restart your computer
```

3. After restart, download and install the WSL2 Linux kernel update:
   - Download from: https://aka.ms/wsl2kernel
   - Run the installer

4. Set WSL 2 as default:
```powershell
wsl --set-default-version 2
```

### Step 2: Install Docker Desktop
1. Download Docker Desktop from: https://www.docker.com/products/docker-desktop/
2. Run the installer (Docker Desktop Installer.exe)
3. During installation:
   - Ensure "Use WSL 2 instead of Hyper-V" is selected
   - Click "Ok" to proceed
4. Restart your computer when prompted

### Step 3: Verify Installation
1. Open a new terminal (Command Prompt or PowerShell)
2. Run:
```bash
docker --version
docker-compose --version
```
3. You should see version information for both commands

### Step 4: Test Docker
Run a test container:
```bash
docker run hello-world
```

## Project Docker Architecture

Our application uses a multi-container setup:

```
┌─────────────────────────────────────────┐
│         Docker Host (Your PC)           │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐ │
│  │    Docker Network: app-network    │ │
│  ├───────────────────────────────────┤ │
│  │                                   │ │
│  │  ┌──────────────┐  ┌────────────┐│ │
│  │  │ Flask App    │  │  MongoDB   ││ │
│  │  │ Container    │  │  Container ││ │
│  │  │              │  │            ││ │
│  │  │ Port: 5000   │  │ Port: 27017││ │
│  │  └──────────────┘  └────────────┘│ │
│  │                                   │ │
│  └───────────────────────────────────┘ │
│                                         │
└─────────────────────────────────────────┘
```

### Container Details

#### 1. Flask Application Container
- **Image**: Python 3.11-slim
- **Port**: 5000 (mapped to host)
- **Environment**: Development/Production
- **Auto-restart**: Yes
- **Volume**: ./backend mounted to /app

#### 2. MongoDB Container
- **Image**: MongoDB 7.0
- **Port**: 27017 (internal)
- **Data Persistence**: Volume mounted
- **Authentication**: Enabled
- **Database**: fairprice_db

## Running the Application

### Quick Start (Development)

1. **Navigate to project root**:
```bash
cd c:/Users/Admin/Documents/GitHub/fairprice-chefs-spm-is212
```

2. **Start all services**:
```bash
docker-compose up --build
```

3. **Access the application**:
- Flask API: http://localhost:5000
- API Documentation: http://localhost:5000/api/docs

4. **Stop the services**:
```bash
# Press Ctrl+C in the terminal, then:
docker-compose down
```

### Production Deployment

1. **Build for production**:
```bash
docker-compose -f docker-compose.prod.yml build
```

2. **Start in detached mode**:
```bash
docker-compose -f docker-compose.prod.yml up -d
```

3. **View logs**:
```bash
docker-compose logs -f flask-app
```

4. **Stop production services**:
```bash
docker-compose -f docker-compose.prod.yml down
```

## Docker Commands Reference

### Basic Docker Commands

| Command | Description |
|---------|-------------|
| `docker ps` | List running containers |
| `docker ps -a` | List all containers (including stopped) |
| `docker images` | List all images |
| `docker logs <container>` | View container logs |
| `docker exec -it <container> bash` | Access container shell |
| `docker stop <container>` | Stop a container |
| `docker rm <container>` | Remove a container |
| `docker rmi <image>` | Remove an image |

### Docker Compose Commands

| Command | Description |
|---------|-------------|
| `docker-compose up` | Start services |
| `docker-compose up --build` | Rebuild and start services |
| `docker-compose up -d` | Start in background |
| `docker-compose down` | Stop and remove containers |
| `docker-compose logs` | View all logs |
| `docker-compose logs -f <service>` | Follow logs for specific service |
| `docker-compose ps` | List services status |
| `docker-compose restart` | Restart all services |
| `docker-compose build` | Build/rebuild services |

### Useful Development Commands

**Access MongoDB shell**:
```bash
docker exec -it mongodb mongosh -u admin -p admin123 --authenticationDatabase admin
```

**Run tests in container**:
```bash
docker exec flask-app pytest
```

**View Flask logs**:
```bash
docker logs -f flask-app
```

**Clean up everything** (WARNING: Removes all data):
```bash
docker-compose down -v --rmi all
```

## Environment Variables

The application uses environment variables for configuration. These are set in:
- `.env` file (for local development)
- `docker-compose.yml` (for Docker environment)

### Required Environment Variables

```env
# MongoDB Configuration
MONGODB_URI=mongodb://admin:admin123@mongodb:27017/fairprice_db?authSource=admin
MONGODB_DB=fairprice_db

# Flask Configuration
FLASK_ENV=development
FLASK_DEBUG=True
SECRET_KEY=your-secret-key-here

# API Configuration
API_PORT=5000
```

## Data Persistence

MongoDB data is persisted using Docker volumes:

```yaml
volumes:
  mongodb_data:  # Named volume for MongoDB data
  mongodb_config:  # Named volume for MongoDB config
```

To backup MongoDB data:
```bash
docker exec mongodb mongodump --out /backup --uri="mongodb://admin:admin123@localhost:27017"
docker cp mongodb:/backup ./mongodb-backup
```

To restore MongoDB data:
```bash
docker cp ./mongodb-backup mongodb:/backup
docker exec mongodb mongorestore /backup --uri="mongodb://admin:admin123@localhost:27017"
```

## Troubleshooting

### Common Issues and Solutions

#### 1. Docker Desktop won't start
**Solution**:
- Ensure virtualization is enabled in BIOS
- Check if WSL 2 is properly installed
- Try running as Administrator
- Restart Windows

#### 2. Port already in use
**Error**: `bind: address already in use`
**Solution**:
```bash
# Find process using port 5000
netstat -ano | findstr :5000

# Kill the process (replace PID with actual process ID)
taskkill /PID <PID> /F
```

#### 3. Container can't connect to MongoDB
**Solution**:
- Ensure both containers are on the same network
- Check MongoDB is running: `docker ps`
- Verify connection string uses container name: `mongodb://mongodb:27017`

#### 4. Changes not reflecting
**Solution**:
```bash
# Rebuild the container
docker-compose down
docker-compose up --build
```

#### 5. Out of disk space
**Solution**:
```bash
# Clean up unused Docker resources
docker system prune -a --volumes
```

#### 6. MongoDB authentication failed
**Solution**:
- Check credentials in docker-compose.yml match .env file
- Remove volume and recreate: `docker-compose down -v`

### Checking Container Health

**Flask App Health Check**:
```bash
curl http://localhost:5000/health
```

**MongoDB Health Check**:
```bash
docker exec mongodb mongosh --eval "db.adminCommand('ping')"
```

### Viewing Logs

**All services**:
```bash
docker-compose logs
```

**Specific service with timestamp**:
```bash
docker-compose logs -t flask-app
```

**Follow logs in real-time**:
```bash
docker-compose logs -f
```

## Performance Optimization

### Development Settings
- Hot reload enabled
- Debug mode on
- Verbose logging

### Production Settings
- Multi-worker setup (gunicorn)
- Optimized Python image
- Resource limits set
- Health checks enabled

### Resource Limits (Production)
```yaml
deploy:
  resources:
    limits:
      cpus: '1.0'
      memory: 512M
    reservations:
      cpus: '0.5'
      memory: 256M
```

## Security Considerations

1. **Never commit .env files** with real credentials
2. **Use secrets management** in production
3. **Enable MongoDB authentication** always
4. **Use non-root users** in containers
5. **Keep images updated** regularly
6. **Scan images for vulnerabilities**:
```bash
docker scan flask-app:latest
```

## Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [Flask Docker Best Practices](https://flask.palletsprojects.com/en/2.3.x/deploying/docker/)
- [MongoDB Docker Documentation](https://hub.docker.com/_/mongo)