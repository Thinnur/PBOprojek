#!/bin/bash

# TaskFlow Pro Development Setup Script
# This script sets up the development environment for TaskFlow Pro

set -e

echo "🚀 Setting up TaskFlow Pro development environment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is installed
check_docker() {
    print_status "Checking Docker installation..."
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    
    print_success "Docker and Docker Compose are installed"
}

# Check if Node.js is installed
check_node() {
    print_status "Checking Node.js installation..."
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js 18+ first."
        exit 1
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_error "Node.js version 18+ is required. Current version: $(node --version)"
        exit 1
    fi
    
    print_success "Node.js $(node --version) is installed"
}

# Create necessary directories
create_directories() {
    print_status "Creating necessary directories..."
    
    mkdir -p logs
    mkdir -p frontend/src/{components,pages,hooks,utils,types,store,services,styles,assets,constants,contexts,layouts,features}
    mkdir -p backend/{api-gateway,auth-service,task-service,notification-service,file-service}/src/{config,middleware,routes,utils,models,services}
    mkdir -p shared/src/{types,utils,constants}
    mkdir -p docs/{api,deployment,development}
    mkdir -p scripts
    
    print_success "Directories created"
}

# Install dependencies for shared package
install_shared_deps() {
    print_status "Installing shared package dependencies..."
    cd shared
    npm install
    npm run build
    cd ..
    print_success "Shared package dependencies installed"
}

# Install dependencies for backend services
install_backend_deps() {
    print_status "Installing backend service dependencies..."
    
    services=("api-gateway" "auth-service" "task-service" "notification-service" "file-service")
    
    for service in "${services[@]}"; do
        print_status "Installing dependencies for $service..."
        cd "backend/$service"
        npm install
        cd ../..
    done
    
    print_success "Backend service dependencies installed"
}

# Install dependencies for frontend
install_frontend_deps() {
    print_status "Installing frontend dependencies..."
    cd frontend
    npm install
    cd ..
    print_success "Frontend dependencies installed"
}

# Create environment files
create_env_files() {
    print_status "Creating environment files..."
    
    # Create .env file for development
    cat > .env << EOF
# TaskFlow Pro Development Environment
NODE_ENV=development

# Database
DATABASE_URL=postgresql://taskflow_user:taskflow_password@localhost:5432/taskflow_pro
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Service URLs
AUTH_SERVICE_URL=http://localhost:3001
TASK_SERVICE_URL=http://localhost:3002
NOTIFICATION_SERVICE_URL=http://localhost:3003
FILE_SERVICE_URL=http://localhost:3004

# CORS
CORS_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:3002,http://localhost:3003,http://localhost:3004

# Email (for development, you can use Mailtrap)
EMAIL_SERVICE=smtp
EMAIL_HOST=smtp.mailtrap.io
EMAIL_PORT=2525
EMAIL_USER=your-mailtrap-user
EMAIL_PASSWORD=your-mailtrap-password
EMAIL_FROM=noreply@taskflowpro.com

# AWS S3 (optional for development)
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=us-east-1
AWS_S3_BUCKET=taskflow-files-dev

# OAuth (optional for development)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
MICROSOFT_CLIENT_ID=your-microsoft-client-id
MICROSOFT_CLIENT_SECRET=your-microsoft-client-secret

# Feature flags
ENABLE_WEBSOCKET=true
ENABLE_FILE_UPLOAD=true
ENABLE_OAUTH=false
ENABLE_ANALYTICS=false
ENABLE_SWAGGER=true
ENABLE_CORS=true

# Development settings
LOG_LEVEL=debug
ENABLE_METRICS=false
REQUEST_TIMEOUT=30000
PROXY_TIMEOUT=30000
HEALTH_CHECK_INTERVAL=30000
CACHE_TTL=300
DEFAULT_PAGE_SIZE=20
MAX_PAGE_SIZE=100
MAX_FILE_SIZE=10485760
EOF

    print_success "Environment files created"
    print_warning "Please update the .env file with your actual configuration values"
}

# Start services with Docker
start_services() {
    print_status "Starting services with Docker Compose..."
    
    # Stop any existing containers
    docker-compose down
    
    # Build and start services
    docker-compose up -d --build
    
    print_success "Services started"
    print_status "Waiting for services to be ready..."
    sleep 30
    
    # Check if services are running
    if docker-compose ps | grep -q "Up"; then
        print_success "All services are running"
    else
        print_error "Some services failed to start. Check logs with: docker-compose logs"
        exit 1
    fi
}

# Display setup information
display_info() {
    echo ""
    echo "🎉 TaskFlow Pro development environment setup complete!"
    echo ""
    echo "📋 Services:"
    echo "  • Frontend: http://localhost:3000"
    echo "  • API Gateway: http://localhost:8000"
    echo "  • API Documentation: http://localhost:8000/api-docs"
    echo "  • Health Check: http://localhost:8000/health"
    echo "  • Database Admin: http://localhost:8080"
    echo "  • Redis Commander: http://localhost:8081"
    echo ""
    echo "🔑 Default credentials:"
    echo "  • Email: admin@taskflowpro.com"
    echo "  • Password: admin123"
    echo ""
    echo "📁 Project structure:"
    echo "  • Frontend: ./frontend/"
    echo "  • Backend: ./backend/"
    echo "  • Shared: ./shared/"
    echo "  • Documentation: ./docs/"
    echo ""
    echo "🚀 Next steps:"
    echo "  1. Update .env file with your configuration"
    echo "  2. Start development: npm run dev (in frontend directory)"
    echo "  3. Check logs: docker-compose logs -f"
    echo "  4. Stop services: docker-compose down"
    echo ""
    echo "📚 Documentation:"
    echo "  • API Docs: http://localhost:8000/api-docs"
    echo "  • README: ./README.md"
    echo ""
}

# Main setup function
main() {
    echo "TaskFlow Pro Development Setup"
    echo "=============================="
    echo ""
    
    check_docker
    check_node
    create_directories
    install_shared_deps
    install_backend_deps
    install_frontend_deps
    create_env_files
    start_services
    display_info
}

# Run main function
main "$@"