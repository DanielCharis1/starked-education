# StarkEd Deployment Guide

This guide covers deploying the StarkEd decentralized education platform to any cloud platform or hosting service.

## 🚀 Quick Deployment

### Using Docker Compose (Recommended)

1. **Clone and Setup**
   ```bash
   git clone https://github.com/jobbykings/starked-education.git
   cd starked-education
   cp .env.example .env
   ```

2. **Configure Environment Variables**
   Edit `.env` file with your configuration:
   ```bash
   # Database
   POSTGRES_PASSWORD=your_secure_password
   
   # Stellar Configuration
   STELLAR_NETWORK=testnet  # Change to 'mainnet' for production
   STELLAR_SECRET_KEY=your_stellar_secret_key
   CONTRACT_ADDRESS=your_deployed_contract_address
   
   # Security
   JWT_SECRET=your_super_secret_jwt_key
   ```

3. **Deploy**
   ```bash
   docker-compose up -d
   ```

4. **Access**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:3001
   - Health Check: http://localhost/health

## 🌐 Platform-Specific Deployment

### GrantFox Platform Deployment

Since GrantFox appears to be a deployment platform, follow these steps:

1. **Prepare Your Project**
   - Ensure all Docker files are present
   - Configure environment variables
   - Test locally first

2. **Required Files for Upload**
   - `Dockerfile` ✅
   - `docker-compose.yml` ✅
   - `.env.example` (copy to `.env` and configure)
   - `package.json` ✅
   - Source code in `/frontend`, `/backend`, `/contracts`

3. **Environment Variables Required**
   ```bash
   NODE_ENV=production
   PORT=3001
   STELLAR_NETWORK=testnet
   STELLAR_SECRET_KEY=your_stellar_secret_key
   STELLAR_HORIZON_URL=https://horizon-testnet.stellar.org
   STELLAR_RPC_URL=https://soroban-testnet.stellar.org
   CONTRACT_ADDRESS=your_deployed_contract_address
   DATABASE_URL=postgresql://username:password@localhost:5432/starked_education
   REDIS_URL=redis://localhost:6379
   JWT_SECRET=your_super_secret_jwt_key
   NEXT_PUBLIC_API_URL=http://localhost:3001
   NEXT_PUBLIC_STELLAR_NETWORK=testnet
   NEXT_PUBLIC_CONTRACT_ADDRESS=your_deployed_contract_address
   ```

### Alternative Deployment Methods

#### 1. Manual Deployment

**Prerequisites:**
- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- Rust (for smart contracts)

**Steps:**
```bash
# Install dependencies
npm run install:all

# Setup database
createdb starked_education

# Deploy smart contracts
cd contracts
npm run deploy:testnet

# Start backend
cd ../backend
npm run dev

# Start frontend
cd ../frontend
npm run dev
```

#### 2. Cloud Platform Deployment

**AWS/Azure/GCP:**
1. Create container registry
2. Build and push Docker image
3. Deploy to container service
4. Configure managed databases
5. Set up load balancer

**Vercel (Frontend only):**
```bash
cd frontend
vercel --prod
```

**Heroku:**
```bash
# Create apps
heroku create starked-backend
heroku create starked-frontend

# Set environment variables
heroku config:set NODE_ENV=production -a starked-backend
heroku config:set DATABASE_URL=your_database_url -a starked-backend

# Deploy
git subtree push --prefix backend heroku main
git subtree push --prefix frontend heroku main
```

## 🔧 Configuration

### Smart Contract Deployment

1. **Local Testing:**
   ```bash
   stellar standalone start
   cd contracts
   npm run deploy:local
   ```

2. **Testnet:**
   ```bash
   cd contracts
   npm run deploy:testnet
   ```

3. **Mainnet:**
   ```bash
   cd contracts
   npm run deploy:mainnet
   ```

### Database Setup

```bash
# Create database
createdb starked_education

# Run migrations
cd backend
npm run migrate

# Seed data (optional)
npm run seed
```

## 📊 Monitoring

### Health Checks

- **Backend:** `GET /api/health`
- **Frontend:** `GET /api/health` (proxied)
- **Database:** PostgreSQL health check
- **Redis:** Redis ping check

### Logs

```bash
# View logs
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
```

## 🔒 Security Considerations

1. **Environment Variables:**
   - Never commit `.env` files
   - Use secure secrets management
   - Rotate keys regularly

2. **Network Security:**
   - Use HTTPS in production
   - Configure firewall rules
   - Enable rate limiting

3. **Database Security:**
   - Use strong passwords
   - Enable SSL connections
   - Regular backups

## 🚨 Troubleshooting

### Common Issues

1. **Contract Deployment Fails:**
   - Check Stellar network status
   - Verify secret key format
   - Ensure sufficient XLM balance

2. **Database Connection:**
   - Verify connection string
   - Check database is running
   - Confirm credentials

3. **Frontend Build Errors:**
   - Clear node_modules and reinstall
   - Check environment variables
   - Verify API endpoints

### Debug Commands

```bash
# Check container status
docker-compose ps

# Restart services
docker-compose restart

# Rebuild images
docker-compose build --no-cache

# Access container shell
docker-compose exec backend sh
docker-compose exec frontend sh
```

## 📈 Scaling

### Horizontal Scaling

```yaml
# docker-compose.scale.yml
version: '3.8'
services:
  backend:
    deploy:
      replicas: 3
  
  frontend:
    deploy:
      replicas: 2
```

### Load Balancing

Use Nginx or cloud load balancer for high availability.

## 🔄 CI/CD

### GitHub Actions Example

```yaml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Deploy to production
        run: |
          docker-compose up -d
```

## 📞 Support

- **Documentation:** Check `/docs` folder
- **Issues:** GitHub Issues
- **Community:** Discord, Twitter
- **Email:** support@starked-education.org

---

**Note:** Ensure you have proper licenses and permissions for all dependencies before deploying to production.
