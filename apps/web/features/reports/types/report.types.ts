export type ReportBlockType = 'metric' | 'chart' | 'table' | 'text';

export interface ReportBlock {
  id: string;
  type: ReportBlockType;
  title: string;
  config: {
    metricLabel?: string;
    metricValue?: string | number;
    metricChange?: number;
    chartType?: 'line' | 'bar' | 'area' | 'donut';
    chartData?: any;
    textContent?: string;
    tableHeaders?: string[];
    tableRows?: any[];
  };
}

export interface ReportSection {
  id: string;
  title: string;
  description?: string;
  blocks: ReportBlock[];
}

export interface ReportSchedule {
  frequency: 'daily' | 'weekly' | 'monthly';
  dayOfWeek?: number; // 0-6
  dayOfMonth?: number; // 1-31
  time: string; // "09:00"
  recipients: string[];
  format: 'pdf' | 'csv' | 'json';
  enabled: boolean;
}

export interface ReportDocument {
  id: string;
  title: string;
  description?: string;
  templateType?: 'executive' | 'monthly' | 'content' | 'engagement' | 'campaign' | 'custom';
  dateRange: string;
  campaignId?: string | null;
  posts?: Array<{ id: string; provider: string; status: string; text: string; at?: string | null }>;
  sections: ReportSection[];
  schedule?: ReportSchedule | null;
  createdAt: string;
  updatedAt: string;
}
