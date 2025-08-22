import { z } from 'zod';

// Base schemas
export const emailSchema = z.string().email('Invalid email address');
export const passwordSchema = z.string().min(8, 'Password must be at least 8 characters');
export const nameSchema = z.string().min(1, 'Name is required').max(50, 'Name too long');
export const idSchema = z.string().uuid('Invalid ID format');

// Auth schemas
export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  firstName: nameSchema,
  lastName: nameSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const updateProfileSchema = z.object({
  firstName: nameSchema.optional(),
  lastName: nameSchema.optional(),
  avatar: z.string().url('Invalid avatar URL').optional(),
  notifications: z.object({
    email: z.boolean(),
    push: z.boolean(),
    taskAssigned: z.boolean(),
    taskCompleted: z.boolean(),
    taskDueSoon: z.boolean(),
    taskOverdue: z.boolean(),
    commentAdded: z.boolean(),
    projectInvite: z.boolean(),
    teamInvite: z.boolean(),
  }).optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: passwordSchema,
});

// Task schemas
export const taskStatusSchema = z.enum(['todo', 'in_progress', 'review', 'done', 'archived']);
export const taskPrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);

export const createTaskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
  description: z.string().max(1000, 'Description too long').optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  dueDate: z.string().datetime('Invalid date format').optional(),
  projectId: idSchema.optional(),
  assigneeId: idSchema.optional(),
  tags: z.array(z.string().max(20, 'Tag too long')).optional(),
  isRecurring: z.boolean().optional(),
  recurringPattern: z.object({
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    interval: z.number().int().positive('Interval must be positive'),
    endDate: z.string().datetime('Invalid date format').optional(),
    daysOfWeek: z.array(z.number().min(0).max(6)).optional(),
    dayOfMonth: z.number().min(1).max(31).optional(),
  }).optional(),
});

export const updateTaskSchema = createTaskSchema.partial();

export const assignTaskSchema = z.object({
  assigneeId: idSchema,
});

export const createSubtaskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
});

export const updateSubtaskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long').optional(),
  isCompleted: z.boolean().optional(),
});

// Project schemas
export const projectRoleSchema = z.enum(['owner', 'admin', 'member', 'viewer']);

export const createProjectSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
  description: z.string().max(500, 'Description too long').optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid color format'),
  isPublic: z.boolean(),
  teamId: idSchema.optional(),
});

export const updateProjectSchema = createProjectSchema.partial();

export const addProjectMemberSchema = z.object({
  email: emailSchema,
  role: projectRoleSchema,
});

export const updateProjectMemberSchema = z.object({
  role: projectRoleSchema,
});

// Team schemas
export const teamRoleSchema = z.enum(['owner', 'admin', 'member']);

export const createTeamSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
  description: z.string().max(500, 'Description too long').optional(),
  avatar: z.string().url('Invalid avatar URL').optional(),
});

export const updateTeamSchema = createTeamSchema.partial();

export const addTeamMemberSchema = z.object({
  email: emailSchema,
  role: teamRoleSchema,
});

export const updateTeamMemberSchema = z.object({
  role: teamRoleSchema,
});

// Comment schemas
export const createCommentSchema = z.object({
  content: z.string().min(1, 'Comment content is required').max(1000, 'Comment too long'),
});

export const updateCommentSchema = createCommentSchema;

// Pagination schemas
export const paginationSchema = z.object({
  page: z.number().int().positive('Page must be positive').optional(),
  limit: z.number().int().min(1, 'Limit must be at least 1').max(100, 'Limit too high').optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

// Filter schemas
export const taskFiltersSchema = z.object({
  status: z.array(taskStatusSchema).optional(),
  priority: z.array(taskPrioritySchema).optional(),
  assigneeId: idSchema.optional(),
  projectId: idSchema.optional(),
  tags: z.array(z.string()).optional(),
  dueDateFrom: z.string().datetime('Invalid date format').optional(),
  dueDateTo: z.string().datetime('Invalid date format').optional(),
  search: z.string().optional(),
});

export const projectFiltersSchema = z.object({
  search: z.string().optional(),
  isPublic: z.boolean().optional(),
});

export const teamFiltersSchema = z.object({
  search: z.string().optional(),
});

// Notification schemas
export const notificationTypeSchema = z.enum([
  'task_assigned',
  'task_completed',
  'task_due_soon',
  'task_overdue',
  'comment_added',
  'project_invite',
  'team_invite',
  'general',
]);

export const notificationFiltersSchema = z.object({
  isRead: z.boolean().optional(),
  type: notificationTypeSchema.optional(),
});

// Search schemas
export const searchSchema = z.object({
  query: z.string().min(1, 'Search query is required'),
  type: z.enum(['tasks', 'projects', 'teams', 'users']).optional(),
  page: z.number().int().positive('Page must be positive').optional(),
  limit: z.number().int().min(1, 'Limit must be at least 1').max(100, 'Limit too high').optional(),
});

// Dashboard schemas
export const dashboardStatsSchema = z.object({
  period: z.enum(['day', 'week', 'month', 'year']).optional(),
  projectId: idSchema.optional(),
  teamId: idSchema.optional(),
});

export const analyticsSchema = z.object({
  period: z.enum(['day', 'week', 'month', 'year']).optional(),
  projectId: idSchema.optional(),
  teamId: idSchema.optional(),
  metrics: z.array(z.string()).optional(),
});

// File upload schemas
export const fileUploadSchema = z.object({
  file: z.instanceof(File, { message: 'File is required' }),
});

// WebSocket schemas
export const webSocketMessageSchema = z.object({
  type: z.string(),
  payload: z.any(),
  timestamp: z.date(),
});

// Export all schemas
export const schemas = {
  // Auth
  register: registerSchema,
  login: loginSchema,
  refreshToken: refreshTokenSchema,
  updateProfile: updateProfileSchema,
  forgotPassword: forgotPasswordSchema,
  resetPassword: resetPasswordSchema,

  // Tasks
  createTask: createTaskSchema,
  updateTask: updateTaskSchema,
  assignTask: assignTaskSchema,
  createSubtask: createSubtaskSchema,
  updateSubtask: updateSubtaskSchema,

  // Projects
  createProject: createProjectSchema,
  updateProject: updateProjectSchema,
  addProjectMember: addProjectMemberSchema,
  updateProjectMember: updateProjectMemberSchema,

  // Teams
  createTeam: createTeamSchema,
  updateTeam: updateTeamSchema,
  addTeamMember: addTeamMemberSchema,
  updateTeamMember: updateTeamMemberSchema,

  // Comments
  createComment: createCommentSchema,
  updateComment: updateCommentSchema,

  // Filters
  taskFilters: taskFiltersSchema,
  projectFilters: projectFiltersSchema,
  teamFilters: teamFiltersSchema,
  notificationFilters: notificationFiltersSchema,

  // Pagination
  pagination: paginationSchema,

  // Search
  search: searchSchema,

  // Dashboard
  dashboardStats: dashboardStatsSchema,
  analytics: analyticsSchema,

  // File upload
  fileUpload: fileUploadSchema,

  // WebSocket
  webSocketMessage: webSocketMessageSchema,
};

// Type inference helpers
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type TaskFilters = z.infer<typeof taskFiltersSchema>;
export type PaginationParams = z.infer<typeof paginationSchema>;