import { Component, OnInit } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from "@angular/common/http";
import { User } from "../users/users.component";
import { DataService } from "../../data.service";
import { environment } from "../../environments/environment";

export interface Report {
    id: number;
    from: number;
    type: string;
    subject: string;
    subject_id: number;
    message: string;
    meta: string;
    iat: number;
    tags: string;
}

@Component({
    selector: 'app-feedbacks',
    standalone: false,
    templateUrl: './feedbacks.component.html',
    styleUrls: ['./feedbacks.component.css']
})
export class FeedbacksComponent implements OnInit {
    reports: Report[] = [];
    error: string = '';

    currentPage: number = 1;
    limit: number = 20;
    total: number = 0;

    sortBy: string = 'iat';
    sortOrder: 'ASC' | 'DESC' = 'DESC';

    startDate: string = '';
    endDate: string = '';

    constructor(private http: HttpClient, private dataService: DataService) {}

    ngOnInit(): void {
        this.getReports();
    }

    getReports(): void {
        this.reports = [];
        this.error = '';

        const params: { [key: string]: any } = {
            page: this.currentPage,
            limit: this.limit,
            sortBy: this.sortBy,
            sortOrder: this.sortOrder
        };

        if (this.startDate) {
            params['startDate'] = this.startDate;
        }
        if (this.endDate) {
            params['endDate'] = this.endDate;
        }


        this.dataService.sendRequest<any>('GET', `${environment.apiUrl}/get_reports`, params)
            .subscribe(
                (response) => {
                    this.reports = response.data;
                    this.total = response.total;
                    this.limit = response.limit;
                    this.currentPage = response.page;
                    this.sortBy = response.sortBy;
                    this.sortOrder = response.sortOrder;
                },
                (error) => {
                    console.error('Error fetching reports:', error);
                    this.error = 'Error fetching data from the server';
                }
            );
    }


    changeSort(field: string): void {
        if (this.sortBy === field) {
            this.sortOrder = this.sortOrder === 'ASC' ? 'DESC' : 'ASC';
        } else {
            this.sortBy = field;
            this.sortOrder = 'ASC';
        }
        this.getReports();
    }

    getSortIcon(field: string): string {
        if (this.sortBy !== field) return '';
        return this.sortOrder === 'ASC' ? 'sort-asc' : 'sort-desc';
    }

    nextPage(): void {
        const maxPage = Math.ceil(this.total / this.limit);

        if (this.currentPage < maxPage) {
            this.currentPage += 1;
            this.getReports();
        }
    }

    prevPage(): void {
        if (this.currentPage > 1) {
            this.currentPage -= 1;
            this.getReports();
        }
    }
    get maxPage(): number {
        return Math.ceil(this.total / this.limit);
    }
    updateReport(report: Report): void {
        this.dataService.sendRequest<User>('PUT', `${environment.apiUrl}/edit_report`, report)
            .subscribe(
                (response: any) => {
                    console.log('Report updated:', response);
                    alert('Report successfully updated!');
                },
                (error: any) => {
                    console.error('Error updating report:', error);
                    alert('Failed to update report');
                }
            );
    }

    deleteReport(reportId: number): void {
        if (!confirm(`Are you sure you want to delete report #${reportId}?`)) return;

        this.http.delete(`${environment.apiUrl}/delete_report?id=${reportId}`, { withCredentials: true })
            .subscribe(
                (response) => {
                    console.log('Report deleted:', response);
                    this.reports = this.reports.filter(r => r.id !== reportId);
                    this.total--;
                    alert('Report successfully deleted!');
                },
                (error) => {
                    console.error('Error deleting report:', error);
                    alert('Failed to delete report');
                }
            );
    }
}
