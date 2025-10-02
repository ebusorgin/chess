import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import {environment} from "./environments/environment";

@Injectable({
    providedIn: 'root'
})
export class DataService {
    private token: string | null = null;
    public role: string | null = null;
    isAuthenticated: boolean = false;

    constructor(private http: HttpClient, private router: Router) {
        this.loadAuthData();
    }

    login(password: string,username:string): Observable<boolean> {
        return this.http.post<{ token: string, role: string }>(`${environment.apiUrl}/auth`, { password,username }, { withCredentials: true })
            .pipe(
                tap(response => {
                    this.token = response.token;
                    this.role = response.role;
                    this.isAuthenticated = true;

                    localStorage.setItem('auth_token', this.token);
                    localStorage.setItem('user_role', this.role);
                }),
                map(() => true),
                catchError(() => {
                    this.isAuthenticated = false;
                    return of(false);
                })
            );
    }

    checkAuth() {
         this.sendRequest('POST',`${environment.apiUrl}/auth_validate`, {})
            .subscribe(
                (response: any) => {
console.log("response",response);
                    if (response.success) {
                        this.isAuthenticated = true;
                        return true;
                    } else {
                        this.logout();
                        return false;
                    }
                },
                (error) => {
                    console.error('Error when uploading users:', error);

                }
            );
    }

    logout(): void {
        document.cookie = "auth_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/";

        localStorage.removeItem('auth_token');
        localStorage.removeItem('user_role');

        this.token = null;
        this.role = null;
        this.isAuthenticated = false;

        this.router.navigate(['/auth']);
    }

    sendRequest<T>(
        method: 'GET' | 'POST' | 'PUT' | 'DELETE' ,
        url: string,
        data?: any,
        headers?: HttpHeaders
    ): Observable<T> {
        const options = {
            headers: headers || this.getAuthHeaders(),
            withCredentials: true,
        };

        if (method === 'GET') {
            return this.http.get<T>(url, { ...options, params: data }).pipe(
                catchError((error) => {
                    console.error(`GET request to ${url} failed:`, error);
                    throw error;
                })
            );
        } else if (method === 'POST') {
            return this.http.post<T>(url, data, options).pipe(
                catchError((error) => {
                    console.error(`POST request to ${url} failed:`, error);
                    throw error;
                })
            );
        }else if (method === 'PUT') {
            return this.http.put<T>(url, data, options).pipe(
                catchError((error) => {
                    console.error(`PUT request to ${url} failed:`, error);
                    throw error;
                })
            );
        } else {
            console.error(`Unsupported request method: ${method}`);
            return of(null as unknown as T);
        }
    }

    getAuthHeaders(): HttpHeaders {
        return new HttpHeaders({
            'Authorization': `Bearer ${this.token}`
        });
    }

    private loadAuthData(): void {
        this.token = localStorage.getItem('auth_token');
        this.role = localStorage.getItem('user_role');
        this.isAuthenticated = !!this.token;
    }
}
