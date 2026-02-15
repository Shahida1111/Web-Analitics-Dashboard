import { Component } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { Title, SafeHtml } from '@angular/platform-browser';
import { LoginService } from 'src/app/services/login.service';
// import { NgxSpinnerService } from 'ngx-spinner';
import { Subscription } from 'rxjs';
@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  auth2FAEnabled: boolean = false;
  isUnderwriter: boolean = false;
  passwordSnippet: SafeHtml | undefined;
  userIdSnippet: SafeHtml | undefined;
  unval: boolean = true;
  pwval: boolean = true;
  auth2FAMsg: boolean = false
  faerr: boolean = false
  user: any = {};
  resdata: boolean = true;
  private BASE_URL: any
  loggedUserInfo: any;
  loginValidationString: string = 'OK';
  loading: boolean = true

  private routeSubscription!: Subscription;
  constructor(
    private router: Router,
    private titleService: Title,
    private loginService: LoginService,
    // private spinner: NgxSpinnerService,
    private route: ActivatedRoute
  ) {
    this.BASE_URL = this.determineServerURL();
  }
  private determineServerURL(): string {
    const isLocalhost = window.location.hostname === 'localhost' && window.location.port === '4200';
    if (isLocalhost) {
      return 'https://ms.khutzi.com';
    } else {
      return window.location.origin;
    }
  }

  ngOnInit() {
    // Set a 2-second delay before hiding the loader
    setTimeout(() => {
      this.loading = false;

    }, 2000); // 2000 milliseconds = 2 seconds

    sessionStorage.removeItem('userId');
    sessionStorage.removeItem("userInfo")
    sessionStorage.removeItem("brokerHierarchy")
    sessionStorage.removeItem('ssoLogOut');

    this.titleService.setTitle("Login | KInsure");
    this.routeSubscription = this.route.queryParams.subscribe(params => {
      if (params['token']) {
        const token = { access_token: params['token'] };
        sessionStorage.setItem('userInfo', JSON.stringify(token));
        this.loginService.getBrokerHierarchy(params['token'], "")
          .subscribe({
            next: (res) => {
              sessionStorage.setItem('brokerHierarchy', JSON.stringify(res));
              this.routeSubscription.unsubscribe();
            },
            error: (error) => {
              this.loginValidationString = this.getErrorMessage(error, 'fetching broker hierarchy');

            }
          });
      } else {
        this.router.navigate(['/login']);
      }
    });
  }

  pwChange() {
    this.passwordSnippet = this.user.password;
  }
  unChange() {
    this.userIdSnippet = this.user.userName;
  }
  doLogout() {
    sessionStorage.removeItem("userInfo")
    sessionStorage.removeItem("brokerHierarchy")
    this.doLogin()
  }
  doLogin() {
    this.loading = true;
    setTimeout(() => {
      this.loading = false;
    }, 2000);
    
    if (sessionStorage.getItem("userInfo") == undefined) {
      this.validateCreds()
      if (this.unval && this.pwval) {
        // this.spinner.show()
        this.loginService.loginWithOAuth(this.user.userName, this.user.password).subscribe({
          next: (response: any) => {
            this.auth2FAMsg = false;
            this.loggedUserInfo = this.loginService.storeUserInfo(response);
            this.loginService.is2FAEnabled(response).subscribe({
              next: (response: any) => {
                this.auth2FAEnabled = response;
                this.user.authCode = "";
                this.user.intermediaryId = ""
                if (!this.auth2FAEnabled) {
                  this.loginService.getBrokerHierarchy(this.loggedUserInfo.access_token, this.user.intermediaryId).subscribe({
                    next: (response: any) => {
                      sessionStorage.setItem("brokerHierarchy", JSON.stringify(response));
                      // this.spinner.hide();
                      this.router.navigate(['dash']);
                    },
                    error: (error: any) => {
                      this.loginValidationString = this.getErrorMessage(error, 'fetching broker hierarchy');

                      // this.spinner.hide();
                    }
                  });
                } else {
                  // this.spinner.hide();
                }
              },
              error: (error: any) => {
                this.loginValidationString = this.getErrorMessage(error, 'checking 2FA');

                // this.spinner.hide();
              }
            });
            this.resdata = true
          },
          error: (error: any) => {
            this.loginValidationString = this.getErrorMessage(error, 'logging in');

            // this.spinner.hide();
            this.resdata = false
          },
        });
        sessionStorage.setItem('userId', this.user.userName);
      }
    } else {
      this.doLogout()
    }

  }
  do2FALogout() {
    this.auth2FAEnabled = false
  }
  validateCreds() {
    if (this.user.userName == '' || this.user.userName == undefined) {
      this.unval = false
    } else {
      this.unval = true
    }
    if (this.user.password == '' || this.user.password == undefined) {
      this.pwval = false
    } else {
      this.pwval = true
    }
  }
  openTerms() {
    window.open(this.BASE_URL + '/images/ERGO_iPartners_Terms_of_Use.pdf', '_blank');
  }
  do2FAuthentication() {
    if (this.user.authCode == '' || this.user.authCode == undefined) {
      this.faerr = true
    } else {
      // this.spinner.show()
      this.loginService.do2FAuthentication(this.user.authCode, this.loggedUserInfo.access_token).subscribe({
        next: (response: any) => {
          this.loginService.getBrokerHierarchy(this.loggedUserInfo.access_token, this.user.intermediaryId).subscribe({
            next: (response: any) => {
              sessionStorage.setItem("brokerHierarchy", JSON.stringify(response));
              // this.spinner.hide();
              this.router.navigate(['products']);
            },
            error: (error: any) => {
              this.loginValidationString = this.getErrorMessage(error, 'fetching broker hierarchy');

              // this.spinner.hide();
            }
          });
        },
        error: (error: any) => {
          // this.spinner.hide()
        }
      });
    }
  }
  ngOnDestroy() {
    this.routeSubscription.unsubscribe();
  }
  private getErrorMessage(error: any, context: string): string {
    if (!error) return `Error during ${context}.`;

    switch (error.status) {
      case 0:
        return 'Server not reachable. Check connection.';
      case 400:
      case 401:
      case 403:
        return 'Login failed, Incorrect user name or password';
      case 500:
        return 'Internal server error. Try later.';
      case 501:
        return 'Feature not implemented. Contact support.';
      case 502:
        return 'Bad gateway. Please try again.';
      case 503:
        return 'Service unavailable. Try again soon.';
    }

    if (error.error?.message) {
      return this.truncate(error.error.message);
    }

    if (error.message) {
      return this.truncate(error.message);
    }

    return `Unexpected error during ${context}.`;
  }

  private truncate(msg: string): string {
    return msg.length > 50 ? msg.substring(0, 47) + '...' : msg;
  }
}
