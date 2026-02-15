import { Component, OnInit } from '@angular/core';
import { SafeResourceUrl } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { EventsService } from 'src/app/services/events.service';
interface ProductStats {
  product: string;
  total_active: number;
  today: string;
  this_week: string;
  this_month: string;
  this_year: string;
  pending_policies: string;
  loadingToday?: boolean;
  loadingWeek?: boolean;
  loadingMonth?: boolean;
  loadingYear?: boolean;

}

@Component({
  selector: 'app-products',
  templateUrl: './products.component.html',
  styleUrls: ['./products.component.scss']
})
export class ProductsComponent implements OnInit {
  loading: boolean = true
  user: any = "";
  apiResponse: any;
  productsSummary: ProductStats[] = [];
  chartUrls: SafeResourceUrl[] = [];
  selectedProduct = 'SME';
  selectedFrequency = 'daily';
  fromDate!: string; // yyyy-MM-dd
  toDate!: string;   // yyyy-MM-dd 
  showDateFields: boolean = false;  // initially hidden
  fromTime = Date.now() - 7 * 24 * 60 * 60 * 1000; // default last 7 days
  toTime = Date.now();
  policiesMonthlySummary: any[] = []; // data from API
  expandedMonth: number | null = null; // currently expanded month
  monthLoading: number | null = null; // <-- Add this line
  copiedPolicies: Set<string> = new Set();



  months: string[] = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];


  constructor(
    private eventsService: EventsService,
    private router: Router,
  ) { }

  ngOnInit(): void {

    // Set a 2-second delay before hiding the loader
    setTimeout(() => {
      this.loading = false;
      this.fetchUser();
      this.fetchSummary();
      this.fetchPoliciesMonthlySummary();
    }, 2000); // 2000 milliseconds = 2 seconds
  }

  fetchUser() {
    this.user = "Developer"
  }

  fetchSummary(): void {
    this.eventsService.getProductsSummary().subscribe({
      next: (res) => {
        // Add loader flags to each product
        this.productsSummary = res.data.map((p: ProductStats) => ({
          ...p,
          loadingToday: true,
          loadingWeek: true,
          loadingMonth: true,
          loadingYear: true
        }));


        // Simulate delay, then hide loaders
        this.productsSummary.forEach((p, index) => {
          setTimeout(() => {
            p.loadingToday = false;
            p.loadingWeek = false;
            p.loadingMonth = false;
            p.loadingYear = false;
          }, 2000 + index * 200); // 2s + optional stagger
        });

        console.log('Product summary with loaders:', this.productsSummary);
      },
      error: (err) => {
        console.error('Error fetching product summary:', err);
      }
    });
  }


  fetchPoliciesMonthlySummary(): void {
    this.eventsService.getPoiciesMonthlySummary().subscribe({
      next: (res) => {
        this.policiesMonthlySummary = res.data; // array of month+product data
        console.log('Policies summary:', this.policiesMonthlySummary);
        this.expandedMonth = null; // reset expanded month
      },
      error: (err) => console.error('Error fetching policies summary:', err)
    });
  }

  // called when a month accordion is clicked
  toggleMonth(monthNum: number) {
    this.expandedMonth = this.expandedMonth === monthNum ? null : monthNum;
  }

  // get grafanaUrl() {
  //   return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.fromTime}&to=${this.toTime}&timezone=browser&tab=queries&showCategory=Legend&theme=light&panelId=3&__feature.dashboardSceneSolo=true`;
  // }

   get grafanaUrl() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.fromTime}&to=${this.toTime}&timezone=browser&tab=queries&showCategory=Legend&theme=light&panelId=3&__feature.dashboardSceneSolo=true`;
  }

  // Example: update when user selects new dates
  updateRange(from: number, to: number) {
    this.fromTime = from;
    this.toTime = to;
  }

  updateFrom(value: any) {
    console.log("FROM value:", value.target.valueAsNumber)
    if (value.target.valueAsNumber) {
      this.fromTime = value.target.valueAsNumber
    }
  }
  // Called when product is changed
  selectedProductdisplay() {

    this.monthLoading = -1; // -1 indicates global spinner for all months
    this.expandedMonth = null; // reset accordion

    // Simulate data fetch delay (replace with API call if needed)
    setTimeout(() => {
      this.monthLoading = null; // hide spinner after 0.5s
    }, 1000);
  }
  // Filter policies by month AND selected product
  getMonthPolicies(monthNum: number) {
    return this.policiesMonthlySummary.filter(
      (p) => p.month_num === monthNum && p.product === this.selectedProduct
    );
  }
  copyToClipboard(value: string) {
    navigator.clipboard.writeText(value).then(() => {
      this.copiedPolicies.add(value);  // add to set

      // Remove after 2 seconds
      setTimeout(() => {
        this.copiedPolicies.delete(value);
      }, 500);
    }).catch(err => {
      console.error('Failed to copy: ', err);
    });
  }

  updateTo(value: any) {
    console.log("TO value:", value.target.valueAsNumber)
    if (value.target.valueAsNumber) {
      this.toTime = value.target.valueAsNumber
    }
  }

  navigateToProduct() {
    this.router.navigate(['/products']);
  }
  navigateToDashboard() {
    this.router.navigate(['/dash']);
  }

}
