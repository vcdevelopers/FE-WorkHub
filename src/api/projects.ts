import { apiClient } from "./client";

export const getProjects = (params: any = {}) => {
  const query = new URLSearchParams(params).toString();
  return apiClient(`/projects/${query ? `?${query}` : ''}`);
};

export const createProject = (data: any) => {
  return apiClient("/projects/", {
    method: "POST",
    data,
  });
};

export const updateProject = (id: string, data: any) => {
  return apiClient(`/projects/${id}/`, {
    method: "PATCH",
    data,
  });
};

export const deleteProject = (id: string) => {
  return apiClient(`/projects/${id}/`, {
    method: "DELETE",
  });
};

export const duplicateProject = (id: string) => {
  return apiClient(`/projects/${id}/duplicate/`, {
    method: "POST",
  });
};

export const exportProject = async (id: string, projectName: string) => {
  // Since apiClient might parse JSON automatically, it's safer to use native fetch for downloading CSV
  // but we can just use window.open if it doesn't require authentication in cookies,
  // however, since it requires auth token, we use apiClient with responseType or handle it manually.
  // Assuming apiClient returns the raw response or blob if we pass responseType
  return apiClient(`/projects/${id}/export/`, {
    method: "GET",
    responseType: 'blob' // if axios is used under the hood
  }).then((data: any) => {
    // apiClient returns the blob directly
    const url = window.URL.createObjectURL(new Blob([data], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${projectName || 'Project'}_tasks.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  });
};

export const getDepartments = () => {
  return apiClient("/resources/departments/");
};

export const getTemplates = () => {
  return apiClient("/templates/");
};

export const importTemplate = (templateType: string, projectId: string) => {
  return apiClient(`/templates/${templateType}/import_template/`, {
    method: "POST",
    data: { project_id: projectId },
  });
};

export const exportProjectsExcel = async (projectIds: string[]) => {
  return apiClient(`/projects/export-multiple/?ids=${projectIds.join(',')}`, {
    method: "GET",
    responseType: 'blob'
  }).then((data: any) => {
    const url = window.URL.createObjectURL(new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'exported_projects.xlsx');
    document.body.appendChild(link);
    link.click();
    link.remove();
  });
};

export const getAllProjectsAnalytics = () => {
  return apiClient('/projects/analytics/all/');
};

export const getProjectAnalytics = (projectId: string) => {
  return apiClient(`/projects/analytics/${projectId}/`);
};

export const getRBACRoles = () => {
  return apiClient("/rbac/roles/");
};

export const getTemplateDetail = (templateId: string | number) => {
  return apiClient(`/templates/${templateId}/`);
};

export const publishTemplate = (templateId: string | number) => {
  return apiClient(`/templates/${templateId}/publish/`, {
    method: "POST",
  });
};

export const createTemplateVersion = (templateId: string | number) => {
  return apiClient(`/templates/${templateId}/create_version/`, {
    method: "POST",
  });
};

export const importMultipleTemplates = (
  templateIds: Array<string | number>,
  projectId: string | number,
  roleUserMap: Record<string, string> = {}
) => {
  return apiClient("/templates/import_multiple/", {
    method: "POST",
    data: {
      template_ids: templateIds.map(Number),
      project_id: Number(projectId),
      role_user_map: roleUserMap,
    },
  });
};

export const getProjectBudgetSummary = (projectId: string | number) => {
  return apiClient(`/projects/${projectId}/budget-summary/`);
};

export const getProjectFiles = (projectId: string | number) => {
  return apiClient(`/projects/${projectId}/files/`);
};

export const uploadProjectFile = (projectId: string | number, formData: FormData) => {
  return apiClient(`/projects/${projectId}/files/`, {
    method: "POST",
    data: formData,
  });
};

export const getTaskRequirements = (taskId: string | number) => {
  return apiClient(`/projects/tasks/${taskId}/requirements/`);
};

export const createTaskRequirement = (
  taskId: string | number,
  data: { requirement_type: string; title: string; description?: string; amount: number }
) => {
  return apiClient(`/projects/tasks/${taskId}/requirements/`, {
    method: "POST",
    data,
  });
};

export const reviewTaskRequirement = (
  reqId: string | number,
  decision: "approve" | "reject",
  reason?: string
) => {
  return apiClient(`/projects/requirements/${reqId}/review/`, {
    method: "POST",
    data: { decision, reason: reason || "" },
  });
};

export const approveTaskGate = (taskId: string | number) => {
  return apiClient(`/projects/tasks/${taskId}/approve/`, {
    method: "POST",
  });
};

export const returnTaskGate = (taskId: string | number, reason: string) => {
  return apiClient(`/projects/tasks/${taskId}/return/`, {
    method: "POST",
    data: { reason },
  });
};

export const updateTemplate = (templateId: string | number, data: any) => {
  return apiClient(`/templates/${templateId}/`, {
    method: "PATCH",
    data,
  });
};

export const updateTaskDependency = (
  taskId: string | number,
  action: "add" | "remove",
  dependencyId: string | number
) => {
  return apiClient(`/projects/tasks/${taskId}/dependencies/`, {
    method: "POST",
    data: { action, dependency_id: Number(dependencyId) },
  });
};
