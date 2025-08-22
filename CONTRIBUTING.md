# Contributing to TaskFlow Pro

Thank you for your interest in contributing to TaskFlow Pro! This document provides guidelines and information for contributors.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [Project Structure](#project-structure)
- [Coding Standards](#coding-standards)
- [Testing](#testing)
- [Pull Request Process](#pull-request-process)
- [Issue Reporting](#issue-reporting)
- [Feature Requests](#feature-requests)
- [Documentation](#documentation)
- [Release Process](#release-process)

## Code of Conduct

This project and everyone participating in it is governed by our Code of Conduct. By participating, you are expected to uphold this code.

### Our Standards

- Use welcoming and inclusive language
- Be respectful of differing viewpoints and experiences
- Gracefully accept constructive criticism
- Focus on what is best for the community
- Show empathy towards other community members

### Unacceptable Behavior

- The use of sexualized language or imagery and unwelcome sexual attention or advances
- Trolling, insulting/derogatory comments, and personal or political attacks
- Public or private harassment
- Publishing others' private information without explicit permission
- Other conduct which could reasonably be considered inappropriate

## Getting Started

### Prerequisites

- Node.js 18+
- Docker 20.10+
- Docker Compose 2.0+
- Git

### Fork and Clone

1. Fork the repository on GitHub
2. Clone your fork locally:
   ```bash
   git clone https://github.com/YOUR_USERNAME/taskflow-pro.git
   cd taskflow-pro
   ```
3. Add the upstream repository:
   ```bash
   git remote add upstream https://github.com/taskflow/taskflow-pro.git
   ```

## Development Setup

### Quick Setup

Run the development setup script:

```bash
chmod +x scripts/dev-setup.sh
./scripts/dev-setup.sh
```

### Manual Setup

1. **Install dependencies:**
   ```bash
   # Shared package
   cd shared && npm install && npm run build && cd ..
   
   # Backend services
   cd backend/api-gateway && npm install && cd ../..
   cd backend/auth-service && npm install && cd ../..
   cd backend/task-service && npm install && cd ../..
   cd backend/notification-service && npm install && cd ../..
   cd backend/file-service && npm install && cd ../..
   
   # Frontend
   cd frontend && npm install && cd ..
   ```

2. **Start services:**
   ```bash
   docker-compose up -d postgres redis
   ```

3. **Start development servers:**
   ```bash
   # Terminal 1: API Gateway
   cd backend/api-gateway && npm run dev
   
   # Terminal 2: Auth Service
   cd backend/auth-service && npm run dev
   
   # Terminal 3: Task Service
   cd backend/task-service && npm run dev
   
   # Terminal 4: Frontend
   cd frontend && npm run dev
   ```

## Project Structure

```
taskflow-pro/
├── frontend/                 # React frontend application
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── pages/          # Page components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── store/          # Redux store
│   │   ├── services/       # API services
│   │   ├── utils/          # Utility functions
│   │   ├── types/          # TypeScript types
│   │   └── styles/         # CSS and styling
│   └── public/             # Static assets
├── backend/                 # Microservices backend
│   ├── api-gateway/        # API Gateway service
│   ├── auth-service/       # Authentication service
│   ├── task-service/       # Task management service
│   ├── notification-service/ # Notification service
│   └── file-service/       # File upload service
├── shared/                  # Shared utilities and types
│   ├── src/
│   │   ├── types/          # Shared TypeScript types
│   │   ├── utils/          # Shared utilities
│   │   └── constants/      # Shared constants
├── docker/                  # Docker configurations
├── docs/                    # Documentation
├── scripts/                 # Development scripts
└── tests/                   # End-to-end tests
```

## Coding Standards

### TypeScript

- Use strict TypeScript configuration
- Prefer interfaces over types for object shapes
- Use meaningful type names
- Avoid `any` type - use `unknown` when needed
- Use proper JSDoc comments for public APIs

```typescript
// Good
interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

// Bad
type User = {
  id: any;
  email: string;
  firstName: string;
  lastName: string;
}
```

### JavaScript/Node.js

- Use ES6+ features
- Prefer `const` over `let`, avoid `var`
- Use async/await over Promises
- Use proper error handling
- Follow the Airbnb JavaScript Style Guide

```javascript
// Good
const getUser = async (id) => {
  try {
    const user = await User.findById(id);
    return user;
  } catch (error) {
    logger.error('Failed to get user:', error);
    throw new Error('User not found');
  }
};

// Bad
function getUser(id) {
  return User.findById(id).then(user => {
    return user;
  }).catch(err => {
    console.log(err);
  });
}
```

### React

- Use functional components with hooks
- Use TypeScript for all components
- Follow the React Hooks rules
- Use proper prop types and interfaces
- Keep components small and focused

```typescript
// Good
interface UserCardProps {
  user: User;
  onEdit: (user: User) => void;
}

const UserCard: React.FC<UserCardProps> = ({ user, onEdit }) => {
  const handleEdit = useCallback(() => {
    onEdit(user);
  }, [user, onEdit]);

  return (
    <div className="user-card">
      <h3>{user.firstName} {user.lastName}</h3>
      <p>{user.email}</p>
      <button onClick={handleEdit}>Edit</button>
    </div>
  );
};

// Bad
const UserCard = (props) => {
  return (
    <div>
      <h3>{props.user.firstName} {props.user.lastName}</h3>
      <p>{props.user.email}</p>
      <button onClick={() => props.onEdit(props.user)}>Edit</button>
    </div>
  );
};
```

### CSS/Styling

- Use Tailwind CSS for styling
- Follow BEM methodology for custom CSS
- Use CSS custom properties for theming
- Keep styles modular and reusable
- Use responsive design principles

```css
/* Good */
.user-card {
  @apply bg-white rounded-lg shadow-sm p-4;
}

.user-card__title {
  @apply text-lg font-semibold text-gray-900;
}

.user-card__email {
  @apply text-sm text-gray-600;
}

/* Bad */
.user-card {
  background: white;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  padding: 16px;
}
```

## Testing

### Unit Tests

- Write tests for all business logic
- Use Jest for testing framework
- Aim for 80%+ code coverage
- Use meaningful test descriptions
- Follow AAA pattern (Arrange, Act, Assert)

```typescript
// Good
describe('UserService', () => {
  describe('createUser', () => {
    it('should create a new user with valid data', async () => {
      // Arrange
      const userData = {
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe'
      };
      const mockUser = { id: '1', ...userData };
      jest.spyOn(UserModel, 'create').mockResolvedValue(mockUser);

      // Act
      const result = await userService.createUser(userData);

      // Assert
      expect(result).toEqual(mockUser);
      expect(UserModel.create).toHaveBeenCalledWith(userData);
    });
  });
});
```

### Integration Tests

- Test API endpoints
- Test database operations
- Test service interactions
- Use test databases

### End-to-End Tests

- Test user workflows
- Test critical paths
- Use Playwright or Cypress
- Test across different browsers

### Running Tests

```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# E2E tests
npm run test:e2e

# Coverage
npm run test:coverage
```

## Pull Request Process

### Before Submitting

1. **Create a feature branch:**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes:**
   - Follow coding standards
   - Write tests for new functionality
   - Update documentation
   - Ensure all tests pass

3. **Commit your changes:**
   ```bash
   git add .
   git commit -m "feat: add user profile editing functionality"
   ```

4. **Push to your fork:**
   ```bash
   git push origin feature/your-feature-name
   ```

### Pull Request Guidelines

1. **Title:** Use conventional commit format
   - `feat: add new feature`
   - `fix: resolve bug`
   - `docs: update documentation`
   - `style: formatting changes`
   - `refactor: code restructuring`
   - `test: add tests`
   - `chore: maintenance tasks`

2. **Description:** Include:
   - What the PR does
   - Why the changes are needed
   - How to test the changes
   - Screenshots (if UI changes)
   - Related issues

3. **Checklist:**
   - [ ] Code follows style guidelines
   - [ ] Self-review completed
   - [ ] Tests added/updated
   - [ ] Documentation updated
   - [ ] No breaking changes (or documented)

### Review Process

1. **Automated checks must pass:**
   - Linting
   - Type checking
   - Tests
   - Build process

2. **Code review:**
   - At least one maintainer must approve
   - Address all review comments
   - Update PR as needed

3. **Merge:**
   - Squash commits if needed
   - Use conventional commit message
   - Delete feature branch

## Issue Reporting

### Bug Reports

Use the bug report template and include:

- **Description:** Clear description of the bug
- **Steps to reproduce:** Detailed steps
- **Expected behavior:** What should happen
- **Actual behavior:** What actually happens
- **Environment:** OS, browser, version
- **Screenshots:** If applicable
- **Console logs:** Error messages

### Feature Requests

Use the feature request template and include:

- **Problem:** What problem does this solve?
- **Solution:** Describe the proposed solution
- **Alternatives:** Other solutions considered
- **Additional context:** Any other information

## Documentation

### Code Documentation

- Use JSDoc for public APIs
- Include examples in comments
- Document complex algorithms
- Keep README files updated

```typescript
/**
 * Creates a new user account
 * @param userData - User registration data
 * @returns Promise resolving to created user
 * @throws {ValidationError} When user data is invalid
 * @throws {ConflictError} When email already exists
 * 
 * @example
 * ```typescript
 * const user = await createUser({
 *   email: 'john@example.com',
 *   password: 'securepassword',
 *   firstName: 'John',
 *   lastName: 'Doe'
 * });
 * ```
 */
async function createUser(userData: CreateUserData): Promise<User> {
  // Implementation
}
```

### API Documentation

- Keep OpenAPI/Swagger docs updated
- Include request/response examples
- Document error codes
- Add authentication requirements

### User Documentation

- Write clear user guides
- Include screenshots
- Provide troubleshooting tips
- Keep documentation versioned

## Release Process

### Versioning

We use [Semantic Versioning](https://semver.org/):

- **Major** (1.0.0): Breaking changes
- **Minor** (1.1.0): New features, backward compatible
- **Patch** (1.0.1): Bug fixes, backward compatible

### Release Steps

1. **Prepare release:**
   ```bash
   npm version patch|minor|major
   ```

2. **Update changelog:**
   - Move unreleased changes to new version
   - Add release date
   - Update version numbers

3. **Create release branch:**
   ```bash
   git checkout -b release/v1.0.0
   git push origin release/v1.0.0
   ```

4. **Create pull request:**
   - Review changes
   - Run full test suite
   - Update documentation

5. **Merge and tag:**
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

6. **Deploy:**
   - Deploy to staging
   - Run smoke tests
   - Deploy to production
   - Monitor for issues

## Getting Help

### Resources

- [Documentation](https://docs.taskflowpro.com)
- [API Reference](https://docs.taskflowpro.com/api)
- [GitHub Issues](https://github.com/taskflow/taskflow-pro/issues)
- [Discord Community](https://discord.gg/taskflowpro)

### Contact

- **Email:** contributors@taskflowpro.com
- **Discord:** #contributors channel
- **GitHub Discussions:** For questions and ideas

## Recognition

Contributors will be recognized in:

- Project README
- Release notes
- Contributor hall of fame
- GitHub contributors page

Thank you for contributing to TaskFlow Pro! 🚀