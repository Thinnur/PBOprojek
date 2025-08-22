// API Endpoint Types
export interface ApiEndpoints {
  // Auth endpoints
  'POST /auth/register': RegisterRequest;
  'POST /auth/login': LoginRequest;
  'POST /auth/refresh': RefreshTokenRequest;
  'POST /auth/logout': {};
  'GET /auth/me': {};
  'PUT /auth/profile': UpdateProfileRequest;
  'POST /auth/forgot-password': ForgotPasswordRequest;
  'POST /auth/reset-password': ResetPasswordRequest;

  // Task endpoints
  'GET /tasks': GetTasksRequest;
  'POST /tasks': CreateTaskRequest;
  'GET /tasks/:id': {};
  'PUT /tasks/:id': UpdateTaskRequest;
  'DELETE /tasks/:id': {};
  'POST /tasks/:id/assign': AssignTaskRequest;
  'POST /tasks/:id/complete': {};
  'POST /tasks/:id/subtasks': CreateSubtaskRequest;
  'PUT /tasks/:id/subtasks/:subtaskId': UpdateSubtaskRequest;
  'DELETE /tasks/:id/subtasks/:subtaskId': {};

  // Project endpoints
  'GET /projects': GetProjectsRequest;
  'POST /projects': CreateProjectRequest;
  'GET /projects/:id': {};
  'PUT /projects/:id': UpdateProjectRequest;
  'DELETE /projects/:id': {};
  'POST /projects/:id/members': AddProjectMemberRequest;
  'PUT /projects/:id/members/:userId': UpdateProjectMemberRequest;
  'DELETE /projects/:id/members/:userId': {};

  // Team endpoints
  'GET /teams': GetTeamsRequest;
  'POST /teams': CreateTeamRequest;
  'GET /teams/:id': {};
  'PUT /teams/:id': UpdateTeamRequest;
  'DELETE /teams/:id': {};
  'POST /teams/:id/members': AddTeamMemberRequest;
  'PUT /teams/:id/members/:userId': UpdateTeamMemberRequest;
  'DELETE /teams/:id/members/:userId': {};

  // Comment endpoints
  'GET /tasks/:id/comments': GetCommentsRequest;
  'POST /tasks/:id/comments': CreateCommentRequest;
  'PUT /comments/:id': UpdateCommentRequest;
  'DELETE /comments/:id': {};

  // Attachment endpoints
  'POST /tasks/:id/attachments': UploadAttachmentRequest;
  'DELETE /attachments/:id': {};

  // Notification endpoints
  'GET /notifications': GetNotificationsRequest;
  'PUT /notifications/:id/read': {};
  'PUT /notifications/read-all': {};
  'DELETE /notifications/:id': {};

  // Dashboard endpoints
  'GET /dashboard/stats': GetDashboardStatsRequest;
  'GET /dashboard/analytics': GetAnalyticsRequest;

  // Search endpoints
  'GET /search': SearchRequest;
}

// Request Types
export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  avatar?: string;
  notifications?: NotificationSettings;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface GetTasksRequest {
  page?: number;
  limit?: number;
  status?: string[];
  priority?: string[];
  assigneeId?: string;
  projectId?: string;
  tags?: string[];
  dueDateFrom?: string;
  dueDateTo?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateTaskRequest {
  title: string;
  description?: string;
  status?: string;
  priority?: string;
  dueDate?: string;
  projectId?: string;
  assigneeId?: string;
  tags?: string[];
  isRecurring?: boolean;
  recurringPattern?: {
    frequency: string;
    interval: number;
    endDate?: string;
    daysOfWeek?: number[];
    dayOfMonth?: number;
  };
}

export interface UpdateTaskRequest {
  title?: string;
  description?: string;
  status?: string;
  priority?: string;
  dueDate?: string;
  projectId?: string;
  assigneeId?: string;
  tags?: string[];
  isRecurring?: boolean;
  recurringPattern?: {
    frequency: string;
    interval: number;
    endDate?: string;
    daysOfWeek?: number[];
    dayOfMonth?: number;
  };
}

export interface AssignTaskRequest {
  assigneeId: string;
}

export interface CreateSubtaskRequest {
  title: string;
}

export interface UpdateSubtaskRequest {
  title?: string;
  isCompleted?: boolean;
}

export interface GetProjectsRequest {
  page?: number;
  limit?: number;
  search?: string;
  isPublic?: boolean;
}

export interface CreateProjectRequest {
  name: string;
  description?: string;
  color: string;
  isPublic: boolean;
  teamId?: string;
}

export interface UpdateProjectRequest {
  name?: string;
  description?: string;
  color?: string;
  isPublic?: boolean;
}

export interface AddProjectMemberRequest {
  email: string;
  role: string;
}

export interface UpdateProjectMemberRequest {
  role: string;
}

export interface GetTeamsRequest {
  page?: number;
  limit?: number;
  search?: string;
}

export interface CreateTeamRequest {
  name: string;
  description?: string;
  avatar?: string;
}

export interface UpdateTeamRequest {
  name?: string;
  description?: string;
  avatar?: string;
}

export interface AddTeamMemberRequest {
  email: string;
  role: string;
}

export interface UpdateTeamMemberRequest {
  role: string;
}

export interface GetCommentsRequest {
  page?: number;
  limit?: number;
}

export interface CreateCommentRequest {
  content: string;
}

export interface UpdateCommentRequest {
  content: string;
}

export interface UploadAttachmentRequest {
  file: File;
}

export interface GetNotificationsRequest {
  page?: number;
  limit?: number;
  isRead?: boolean;
  type?: string;
}

export interface GetDashboardStatsRequest {
  period?: string;
  projectId?: string;
  teamId?: string;
}

export interface GetAnalyticsRequest {
  period?: string;
  projectId?: string;
  teamId?: string;
  metrics?: string[];
}

export interface SearchRequest {
  query: string;
  type?: 'tasks' | 'projects' | 'teams' | 'users';
  page?: number;
  limit?: number;
}

// Response Types
export interface AuthResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatar?: string;
    role: string;
  };
  token: string;
  refreshToken: string;
  expiresIn: number;
}

export interface TasksResponse {
  tasks: any[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ProjectsResponse {
  projects: any[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface TeamsResponse {
  teams: any[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface NotificationsResponse {
  notifications: any[];
  unreadCount: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Error Types
export interface ApiError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
}

export interface ValidationError {
  field: string;
  message: string;
  value?: any;
}

// WebSocket Event Types
export interface WebSocketEvents {
  'task:created': { task: any };
  'task:updated': { task: any };
  'task:deleted': { taskId: string };
  'task:assigned': { task: any; assignee: any };
  'task:completed': { task: any };
  'comment:added': { comment: any };
  'notification:new': { notification: any };
  'project:member:added': { project: any; member: any };
  'team:member:added': { team: any; member: any };
}

// Utility Types
export interface NotificationSettings {
  email: boolean;
  push: boolean;
  taskAssigned: boolean;
  taskCompleted: boolean;
  taskDueSoon: boolean;
  taskOverdue: boolean;
  commentAdded: boolean;
  projectInvite: boolean;
  teamInvite: boolean;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface SearchParams {
  query: string;
  filters?: Record<string, any>;
  pagination?: PaginationParams;
}