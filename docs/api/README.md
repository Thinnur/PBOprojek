# TaskFlow Pro API Documentation

## Overview

TaskFlow Pro provides a comprehensive REST API for managing tasks, projects, teams, and user interactions. The API follows RESTful principles and uses JSON for data exchange.

## Base URL

- **Development**: `http://localhost:8000/api`
- **Production**: `https://api.taskflowpro.com/api`

## Authentication

The API uses JWT (JSON Web Tokens) for authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

## Response Format

All API responses follow a consistent format:

```json
{
  "success": true,
  "data": {
    // Response data
  },
  "message": "Optional message",
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5,
    "hasNext": true,
    "hasPrev": false
  }
}
```

## Error Responses

Error responses include an error object:

```json
{
  "success": false,
  "error": {
    "message": "Error description",
    "code": "ERROR_CODE",
    "details": {}
  }
}
```

## Common HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `422` - Validation Error
- `429` - Rate Limited
- `500` - Internal Server Error
- `503` - Service Unavailable

## Rate Limiting

API requests are rate-limited to 100 requests per 15 minutes per IP address. Rate limit headers are included in responses:

- `X-RateLimit-Limit`: Request limit per window
- `X-RateLimit-Remaining`: Remaining requests in current window
- `X-RateLimit-Reset`: Time when the rate limit resets

## Pagination

List endpoints support pagination with the following query parameters:

- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20, max: 100)
- `sortBy`: Field to sort by
- `sortOrder`: Sort direction (`asc` or `desc`)

## Filtering

Many endpoints support filtering with query parameters:

- `search`: Text search across relevant fields
- `status`: Filter by status
- `priority`: Filter by priority
- `assigneeId`: Filter by assignee
- `projectId`: Filter by project
- `tags`: Filter by tags (comma-separated)

## WebSocket Events

Real-time updates are available via WebSocket connection to `/ws`. Events include:

- `task:created` - New task created
- `task:updated` - Task updated
- `task:deleted` - Task deleted
- `task:assigned` - Task assigned to user
- `task:completed` - Task marked as completed
- `comment:added` - New comment added
- `notification:new` - New notification
- `project:member:added` - New project member
- `team:member:added` - New team member

## API Endpoints

### Authentication

#### POST /auth/register
Register a new user account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "member"
    },
    "token": "jwt-token",
    "refreshToken": "refresh-token",
    "expiresIn": 900
  }
}
```

#### POST /auth/login
Authenticate user and get access token.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "rememberMe": false
}
```

#### POST /auth/refresh
Refresh access token using refresh token.

**Request Body:**
```json
{
  "refreshToken": "refresh-token"
}
```

#### POST /auth/logout
Logout user and invalidate session.

#### GET /auth/me
Get current user information.

#### PUT /auth/profile
Update user profile.

**Request Body:**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "avatar": "https://example.com/avatar.jpg"
}
```

#### POST /auth/forgot-password
Send password reset email.

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

#### POST /auth/reset-password
Reset password using token.

**Request Body:**
```json
{
  "token": "reset-token",
  "password": "newpassword123"
}
```

### Tasks

#### GET /tasks
Get list of tasks with optional filtering and pagination.

**Query Parameters:**
- `page`: Page number
- `limit`: Items per page
- `status`: Filter by status (todo, in_progress, review, done, archived)
- `priority`: Filter by priority (low, medium, high, urgent)
- `assigneeId`: Filter by assignee
- `projectId`: Filter by project
- `tags`: Filter by tags
- `dueDateFrom`: Filter by due date from
- `dueDateTo`: Filter by due date to
- `search`: Search in title and description
- `sortBy`: Sort field
- `sortOrder`: Sort direction

#### POST /tasks
Create a new task.

**Request Body:**
```json
{
  "title": "Task title",
  "description": "Task description",
  "status": "todo",
  "priority": "medium",
  "dueDate": "2024-01-15T10:00:00Z",
  "projectId": "project-uuid",
  "assigneeId": "user-uuid",
  "tags": ["urgent", "frontend"],
  "isRecurring": false,
  "recurringPattern": {
    "frequency": "weekly",
    "interval": 1,
    "endDate": "2024-12-31T23:59:59Z",
    "daysOfWeek": [1, 3, 5]
  }
}
```

#### GET /tasks/:id
Get task by ID.

#### PUT /tasks/:id
Update task.

#### DELETE /tasks/:id
Delete task.

#### POST /tasks/:id/assign
Assign task to user.

**Request Body:**
```json
{
  "assigneeId": "user-uuid"
}
```

#### POST /tasks/:id/complete
Mark task as completed.

### Subtasks

#### POST /tasks/:id/subtasks
Add subtask to task.

**Request Body:**
```json
{
  "title": "Subtask title"
}
```

#### PUT /tasks/:id/subtasks/:subtaskId
Update subtask.

#### DELETE /tasks/:id/subtasks/:subtaskId
Delete subtask.

### Comments

#### GET /tasks/:id/comments
Get comments for task.

#### POST /tasks/:id/comments
Add comment to task.

**Request Body:**
```json
{
  "content": "Comment content"
}
```

#### PUT /comments/:id
Update comment.

#### DELETE /comments/:id
Delete comment.

### Projects

#### GET /projects
Get list of projects.

#### POST /projects
Create new project.

**Request Body:**
```json
{
  "name": "Project name",
  "description": "Project description",
  "color": "#3b82f6",
  "isPublic": false,
  "teamId": "team-uuid"
}
```

#### GET /projects/:id
Get project by ID.

#### PUT /projects/:id
Update project.

#### DELETE /projects/:id
Delete project.

#### POST /projects/:id/members
Add member to project.

**Request Body:**
```json
{
  "email": "user@example.com",
  "role": "member"
}
```

#### PUT /projects/:id/members/:userId
Update project member role.

#### DELETE /projects/:id/members/:userId
Remove member from project.

### Teams

#### GET /teams
Get list of teams.

#### POST /teams
Create new team.

**Request Body:**
```json
{
  "name": "Team name",
  "description": "Team description",
  "avatar": "https://example.com/avatar.jpg"
}
```

#### GET /teams/:id
Get team by ID.

#### PUT /teams/:id
Update team.

#### DELETE /teams/:id
Delete team.

#### POST /teams/:id/members
Add member to team.

**Request Body:**
```json
{
  "email": "user@example.com",
  "role": "member"
}
```

#### PUT /teams/:id/members/:userId
Update team member role.

#### DELETE /teams/:id/members/:userId
Remove member from team.

### Attachments

#### POST /tasks/:id/attachments
Upload file attachment.

**Request Body:** Multipart form data with file.

#### DELETE /attachments/:id
Delete attachment.

### Notifications

#### GET /notifications
Get user notifications.

**Query Parameters:**
- `page`: Page number
- `limit`: Items per page
- `isRead`: Filter by read status
- `type`: Filter by notification type

#### PUT /notifications/:id/read
Mark notification as read.

#### PUT /notifications/read-all
Mark all notifications as read.

#### DELETE /notifications/:id
Delete notification.

### Dashboard

#### GET /dashboard/stats
Get dashboard statistics.

**Query Parameters:**
- `period`: Time period (day, week, month, year)
- `projectId`: Filter by project
- `teamId`: Filter by team

#### GET /dashboard/analytics
Get analytics data.

**Query Parameters:**
- `period`: Time period
- `projectId`: Filter by project
- `teamId`: Filter by team
- `metrics`: Array of metrics to include

### Search

#### GET /search
Search across tasks, projects, teams, and users.

**Query Parameters:**
- `query`: Search query
- `type`: Search type (tasks, projects, teams, users)
- `page`: Page number
- `limit`: Items per page

## Data Models

### User
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "firstName": "John",
  "lastName": "Doe",
  "avatar": "https://example.com/avatar.jpg",
  "role": "member",
  "isActive": true,
  "createdAt": "2024-01-01T00:00:00Z",
  "updatedAt": "2024-01-01T00:00:00Z"
}
```

### Task
```json
{
  "id": "uuid",
  "title": "Task title",
  "description": "Task description",
  "status": "todo",
  "priority": "medium",
  "dueDate": "2024-01-15T10:00:00Z",
  "completedAt": null,
  "projectId": "project-uuid",
  "assigneeId": "user-uuid",
  "createdById": "user-uuid",
  "tags": ["urgent", "frontend"],
  "attachments": [],
  "comments": [],
  "subtasks": [],
  "isRecurring": false,
  "recurringPattern": null,
  "createdAt": "2024-01-01T00:00:00Z",
  "updatedAt": "2024-01-01T00:00:00Z"
}
```

### Project
```json
{
  "id": "uuid",
  "name": "Project name",
  "description": "Project description",
  "color": "#3b82f6",
  "isPublic": false,
  "ownerId": "user-uuid",
  "members": [],
  "tasks": [],
  "createdAt": "2024-01-01T00:00:00Z",
  "updatedAt": "2024-01-01T00:00:00Z"
}
```

### Team
```json
{
  "id": "uuid",
  "name": "Team name",
  "description": "Team description",
  "avatar": "https://example.com/avatar.jpg",
  "ownerId": "user-uuid",
  "members": [],
  "projects": [],
  "createdAt": "2024-01-01T00:00:00Z",
  "updatedAt": "2024-01-01T00:00:00Z"
}
```

### Notification
```json
{
  "id": "uuid",
  "type": "task_assigned",
  "title": "Task assigned",
  "message": "You have been assigned a new task",
  "userId": "user-uuid",
  "taskId": "task-uuid",
  "projectId": "project-uuid",
  "teamId": "team-uuid",
  "isRead": false,
  "metadata": {},
  "createdAt": "2024-01-01T00:00:00Z"
}
```

## SDKs and Libraries

### JavaScript/TypeScript
```bash
npm install @taskflow/sdk
```

```javascript
import { TaskFlowClient } from '@taskflow/sdk';

const client = new TaskFlowClient({
  baseUrl: 'http://localhost:8000/api',
  token: 'your-jwt-token'
});

// Get tasks
const tasks = await client.tasks.list();

// Create task
const task = await client.tasks.create({
  title: 'New task',
  description: 'Task description'
});
```

### Python
```bash
pip install taskflow-sdk
```

```python
from taskflow import TaskFlowClient

client = TaskFlowClient(
    base_url='http://localhost:8000/api',
    token='your-jwt-token'
)

# Get tasks
tasks = client.tasks.list()

# Create task
task = client.tasks.create({
    'title': 'New task',
    'description': 'Task description'
})
```

## Support

For API support and questions:

- **Documentation**: https://docs.taskflowpro.com/api
- **Email**: api-support@taskflowpro.com
- **GitHub Issues**: https://github.com/taskflow/taskflow-pro/issues

## Changelog

### v1.0.0 (2024-01-01)
- Initial API release
- Basic CRUD operations for tasks, projects, teams
- Authentication and authorization
- Real-time notifications
- File attachments
- Search functionality
