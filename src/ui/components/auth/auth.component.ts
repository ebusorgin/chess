import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { DataService } from '../../data.service';

@Component({
    selector: 'app-auth',
    templateUrl: './auth.component.html',
    styleUrls: ['./auth.component.css'],
    standalone: false,
})
export class AuthComponent {
    password: string = '';
    username: string = '';
    isLoading: boolean = false;
    errorMessage: string = '';

    constructor(private router: Router, private dataService: DataService) {}

    login() {
        this.isLoading = true;
        this.errorMessage = '';

        this.dataService.login(this.password,this.username).subscribe(success => {
            this.isLoading = false;
            if (success) {
                const role = localStorage.getItem('user_role');
                this.router.navigate(['/']);
            } else {
                this.errorMessage = 'Incorrect password! Try again.';
            }
        }, error => {
            this.isLoading = false;
            this.errorMessage = 'Server error. Please try again later.';
        });
    }
}
