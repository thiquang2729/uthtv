import { jobRepository } from '../models/repositories/jobRepository';
import type { Job, JobAssignment, JobMediaDeliverable } from '../models/entities';

export const jobController = {
  getJobs: async (params?: {
    month?: number;
    year?: number;
    date?: string;
    campaignId?: string;
    userId?: string;
  }): Promise<Job[]> => {
    return jobRepository.findJobs(params);
  },

  getCampaigns: async () => {
    return jobRepository.findCampaigns();
  },

  createCampaign: async (data: {
    name: string;
    description?: string;
    startDate?: string;
    endDate?: string;
  }) => {
    return jobRepository.insertCampaign({
      name: data.name,
      description: data.description || null,
      start_date: data.startDate || null,
      end_date: data.endDate || null,
    });
  },

  deleteCampaign: async (id: string): Promise<void> => {
    return jobRepository.deleteCampaignById(id);
  },

  createJob: async (jobData: any): Promise<Job> => {
    return jobRepository.insertJob({
      date: jobData.date,
      title: jobData.title,
      location: jobData.location || null,
      shift_time: jobData.shiftTime || null,
      campaign_id: jobData.campaignId || null,
    });
  },

  updateJob: async (id: string, jobData: any): Promise<Job> => {
    return jobRepository.updateJobById(id, {
      title: jobData.title,
      location: jobData.location,
      shift_time: jobData.shiftTime,
      campaign_id: jobData.campaignId,
    });
  },

  deleteJob: async (id: string): Promise<void> => {
    return jobRepository.deleteJobById(id);
  },

  assignUser: async (jobId: string, assignmentData: any): Promise<JobAssignment> => {
    return jobRepository.insertAssignment({
      job_id: jobId,
      user_id: assignmentData.userId,
      role: assignmentData.role,
      role_title: assignmentData.roleTitle || null,
      daily_pay: Number(assignmentData.dailyPay) || 0,
      status: assignmentData.status || 'APPROVED',
    });
  },

  updateAssignment: async (id: string, assignmentData: any): Promise<JobAssignment> => {
    const payload: Record<string, any> = {};
    if (assignmentData.role !== undefined) payload.role = assignmentData.role;
    if (assignmentData.roleTitle !== undefined) payload.role_title = assignmentData.roleTitle;
    if (assignmentData.dailyPay !== undefined) payload.daily_pay = Number(assignmentData.dailyPay) || 0;
    if (assignmentData.status !== undefined) payload.status = assignmentData.status;

    return jobRepository.updateAssignmentById(id, payload);
  },

  removeAssignment: async (id: string): Promise<void> => {
    return jobRepository.deleteAssignmentById(id);
  },

  getDeliverables: async (jobId: string): Promise<JobMediaDeliverable[]> => {
    return jobRepository.findDeliverablesByJob(jobId);
  },

  addDeliverable: async (jobId: string, data: {
    title: string;
    driveUrl: string;
    editorId?: string;
    status?: string;
    publishedUrl?: string;
    notes?: string;
  }): Promise<JobMediaDeliverable> => {
    return jobRepository.insertDeliverable({
      job_id: jobId,
      title: data.title,
      drive_url: data.driveUrl,
      editor_id: data.editorId || null,
      status: data.status || 'RAW',
      published_url: data.publishedUrl || null,
      notes: data.notes || null,
    });
  },

  updateDeliverable: async (
    id: string,
    data: {
      title?: string;
      driveUrl?: string;
      status?: 'RAW' | 'EDITING' | 'APPROVED' | 'PUBLISHED';
      publishedUrl?: string;
      notes?: string;
    }
  ): Promise<JobMediaDeliverable> => {
    const payload: Record<string, any> = {};
    if (data.title !== undefined) payload.title = data.title;
    if (data.driveUrl !== undefined) payload.drive_url = data.driveUrl;
    if (data.status !== undefined) payload.status = data.status;
    if (data.publishedUrl !== undefined) payload.published_url = data.publishedUrl || null;
    if (data.notes !== undefined) payload.notes = data.notes || null;
    return jobRepository.updateDeliverableById(id, payload);
  },

  deleteDeliverable: async (id: string): Promise<void> => {
    return jobRepository.deleteDeliverableById(id);
  },
};
