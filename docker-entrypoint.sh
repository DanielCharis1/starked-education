#!/bin/bash

# StarkEd Docker Entry Point Script
set -e

echo "Starting StarkEd Platform..."

# Wait for database to be ready
echo "Waiting for PostgreSQL..."
while ! nc -z postgres 5432; do
  sleep 0.1
done
echo "PostgreSQL is ready!"

# Wait for Redis to be ready
echo "Waiting for Redis..."
while ! nc -z redis 6379; do
  sleep 0.1
done
echo "Redis is ready!"

# Run database migrations if needed
if [ "$NODE_ENV" = "production" ]; then
  echo "Running database migrations..."
  cd /app/backend && npm run migrate || echo "Migrations already applied or not needed"
fi

# Deploy smart contracts if contract address is not set
if [ -z "$CONTRACT_ADDRESS" ] && [ "$NODE_ENV" = "production" ]; then
  echo "Deploying smart contracts..."
  cd /app/contracts
  cargo run --bin deploy --release
fi

# Start the application
if [ "$1" = "npm" ] && [ "$2" = "run" ] && [ "$3" = "start:prod" ]; then
  echo "Starting production servers..."
  
  # Start backend in background
  cd /app/backend && npm start &
  BACKEND_PID=$!
  
  # Wait a moment for backend to start
  sleep 5
  
  # Start frontend
  cd /app/frontend && npm start &
  FRONTEND_PID=$!
  
  echo "Backend PID: $BACKEND_PID"
  echo "Frontend PID: $FRONTEND_PID"
  
  # Wait for both processes
  wait $BACKEND_PID $FRONTEND_PID
else
  exec "$@"
fi
