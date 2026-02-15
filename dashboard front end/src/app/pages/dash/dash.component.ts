import { Component } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { EventsService } from 'src/app/services/events.service';

@Component({
  selector: 'app-dash',
  templateUrl: './dash.component.html',
  styleUrls: ['./dash.component.scss']
})
export class DashComponent {
  updateToTime($event: Event) {
    throw new Error('Method not implemented.');
  }
  updateFromTime($event: Event) {
    throw new Error('Method not implemented.');
  }
  loading: boolean = true
  user: any = "";
  apiResponse: any;
  sme2: boolean = false
  sme3: boolean = false
  pa2: boolean = false
  pa3: boolean = false
  chartUrls: SafeResourceUrl[] = [];

  selectedProduct = '';
  selectedFrequency = 'monthly';
  selectedFrequencyOnMain = 'monthly';
  fromDate!: string; // yyyy-MM-dd
  toDate!: string;   // yyyy-MM-dd 
  fromTime!: number;
  toTime!: number;
  productShowDateFields: boolean = false;  // initially hidden

  mainSelectedFrequency = 'monthly'; // Main dashboard frequency
  mainFromDate!: string; // yyyy-MM-dd
  mainToDate!: string;// yyyy-MM-dd 

  mainShowDateFields: boolean = false;// Main advanced toggle
  fromDateOnMain: string = '';
  toDateOnMain: string = '';
  fromTimeOnMain: string = '';
  toTimeOnMain: string = '';
  mainFromTimestamp!: number;
  mainToTimestamp!: number;

  selectedPage: string = 'home_bounce'; // Default page selection
  pageOptions: string[] = [
    'home_bounce',
    'about_bounce',
    'contact_bounce',
    'pricing_bounce',
    'more_bounce',
    'quotation_bounce',
    'summary_bounce'
  ];


  constructor(private sanitizer: DomSanitizer,
    private eventsService: EventsService,
    private router: Router,
  ) {
    // this.updateCharts();
  }
  // fromTime = Date.now() - 7 * 24 * 60 * 60 * 1000; // default last 7 days
  // toTime = Date.now();

  ngOnInit(): void {
    this.selectedProduct = ""

    // Set a 2-second delay before hiding the loader
    setTimeout(() => {
      this.loading = false;
      this.fetchUser()

      // Set fromDate to today by default
      const today = new Date();
      this.fromDate = today.toISOString().split('T')[0];
      // Set toDate according to the selected frequency
      this.setStartDate();
      this.onMainFrequencyChange()

    }, 2000); // 2000 milliseconds = 2 seconds
  }


  get grafanaUrlBounceRate() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.fromTime}&to=${this.toTime}&timezone=browser&tab=transformations&var-query0=&editIndex=0&var-product=${this.selectedProduct}&theme=light&panelId=5&__feature.dashboardSceneSolo=true`;
  }
  get worstBounce() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.mainFromTimestamp}&to=${this.mainToTimestamp}timezone=browser&var-product=PA&var-page_name=home&theme=light&panelId=28&__feature.dashboardSceneSolo=true`;
  }
  get peakHours() { 
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.mainFromTimestamp}&to=${this.mainToTimestamp}&timezone=browser&var-product=SME&var-page_name=contact&theme=light&panelId=35&__feature.dashboardSceneSolo=true`;
  }
  get TotalEventBounceRate1() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.fromTime}&to=${this.toTime}&timezone=browser&tab=transformations&var-query0=&editIndex=0&var-product=${this.selectedProduct}&theme=light&panelId=7&__feature.dashboardSceneSolo=true`;
  }
  get totalEventBounceRate2() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.fromTime}&to=${this.toTime}&timezone=browser&tab=transformations&var-query0=&editIndex=0&var-product=${this.selectedProduct}&theme=light&panelId=13&__feature.dashboardSceneSolo=true`;
  }
  get smeUserDistributionAcrossPages1() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.fromTime}&to=${this.toTime}&timezone=browser&tab=transformations&var-query0=&editIndex=0&var-product=${this.selectedProduct}&theme=light&panelId=10&__feature.dashboardSceneSolo=true`;
  }
  get smeUserDistributionAcrossPages2() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.fromTime}&to=${this.toTime}&timezone=browser&tab=transformations&var-query0=&editIndex=0&var-product=${this.selectedProduct}&theme=light&panelId=12&__feature.dashboardSceneSolo=true`;
  }
  get AveragePageDuration() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.fromTime}&to=${this.toTime}timezone=browser&tab=transformations&var-query0=&editIndex=0&var-product=${this.selectedProduct}&theme=light&panelId=21&__feature.dashboardSceneSolo=true`;
  }
  get ActiveUsers() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.fromTime}&to=${this.toTime}timezone=browser&tab=transformations&var-query0=&editIndex=0&var-product=${this.selectedProduct}&theme=light&panelId=19&__feature.dashboardSceneSolo=true`;
  }
  get topPages() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.fromTime}&to=${this.toTime}timezone=browser&tab=transformations&var-query0=&editIndex=0&var-product=${this.selectedProduct}&theme=light&panelId=17&__feature.dashboardSceneSolo=true`;
  }
  
  get smeWorstBounce() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.mainFromTimestamp}&to=${this.mainToTimestamp}timezone=browser&var-product=PA&theme=light&panelId=28&__feature.dashboardSceneSolo=true`;
  }
  get smeQuotetoPolicyConversion() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.mainFromTimestamp}&to=${this.mainToTimestamp}timezone=browser&showCategory=Stat%20styles&theme=light&panelId=23&__feature.dashboardSceneSolo=true`;
  }
  get paQuotetoPolicyConversion() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.mainFromTimestamp}&to=${this.mainToTimestamp}timezone=browser&var-product=PA&var-page_name=home&theme=light&panelId=34&__feature.dashboardSceneSolo=true`;
  }

  get totalUnoqueUsers() {
    return `http://localhost:3000/d-solo/fc0a30de-e928-4ff2-8662-a8cc5b5749b9/test?orgId=1&from=${this.mainFromTimestamp}&to=${this.mainToTimestamp}timezone=browser&var-product=PA&var-page_name=contact_bounce&var-Filters=&theme=light&panelId=32&__feature.dashboardSceneSolo=true`;
  }
  get pagesWiseBounceRate() {
    return `http://localhost:3000/d-solo/8b629693-6e77-45cf-b756-5932af69a49b/new-dashboard?orgId=1&from=${this.mainFromTimestamp}&to=${this.mainToTimestamp}timezone=browser&var-page_name=${this.selectedPage}&theme=light&panelId=9&__feature.dashboardSceneSolo=true`;
  }

  tooglesme2(sme2: boolean) {
    this.sme2 = !sme2

  }
  tooglesme3(sme3: boolean) {
    this.sme3 = !sme3

  }
  tooglepa2(pa2: boolean) {
    this.pa2 = !pa2

  }
  tooglepa3(pa3: boolean) {
    this.pa3 = !pa3

  }
  onAdvancedFilterToggle(): void {
    if (this.mainShowDateFields) {
      this.setDefaultDateTimeForMain();
      this.updateMainTimestampRange();
    }
  }
  onMainDateChange(): void {
    this.updateMainTimestampRange();
  }

  onMainTimeChange(): void {
    this.updateMainTimestampRange();
  }
  onMainFrequencyChange() {
    console.log("main frequency changes");
    this.setMainRangeByFrequency(); // Calculate the new main time range
  }
  private setMainRangeByFrequency() {
    const today = new Date();
    // 1. Calculate the START (From) time based on the Main frequency
    const start = new Date(today); // Use today as the true end date
    let end = new Date(start);

    switch (this.selectedFrequencyOnMain) { // Use the Main frequency variable
      case 'daily':
        end.setDate(start.getDate() - 1);
        break;
      case 'weekly':
        end.setDate(start.getDate() - 6);
        break;
      case 'monthly':
        end.setMonth(start.getMonth() - 1);
        break;
      case 'yearly':
        end.setFullYear(start.getFullYear() - 1);
        break;
    }

    // 2. Update Main Time Variables (These feed the Grafana URLs)
    this.mainFromTimestamp = end.getTime(); // The calculated start of the period

    // 3. Set To Time to NOW (or end of today)
    // We set this.mainToTimestamp to the current time, as Grafana usually expects this
    // for "current time" when no advanced filter is used.
    this.mainToTimestamp = today.getTime();

    console.log("Main From Time:", this.mainFromTimestamp);
    console.log("Main To Time:", this.mainToTimestamp);
  }
  setDefaultDateTimeForMain(): void {
    const today = new Date();

    // Format date to yyyy-MM-dd
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayString = `${yyyy}-${mm}-${dd}`;

    // ✅ Assign to MAIN date fields
    this.fromDateOnMain = todayString;
    this.toDateOnMain = todayString;

    // ✅ Assign to MAIN time fields
    this.fromTimeOnMain = '00:00';
    this.toTimeOnMain = '23:59';
  }
  updateMainTimestampRange(): void {
    if (this.fromDateOnMain && this.fromTimeOnMain) {
      this.mainFromTimestamp = new Date(`${this.fromDateOnMain}T${this.fromTimeOnMain}`).getTime();
    }

    if (this.toDateOnMain && this.toTimeOnMain) {
      this.mainToTimestamp = new Date(`${this.toDateOnMain}T${this.toTimeOnMain}`).getTime();
    }
  }

  // Example: update when user selects new dates
  // updateRange(from: number, to: number) {
  //   this.fromTime = from;
  //   this.toTime = to;
  // }

  updateFrom(value: any) {
    console.log("FROM value:", value.target.valueAsNumber)
    if (value.target.valueAsNumber) {
      this.fromTime = value.target.valueAsNumber
    }
  }
  updateTo(value: any) {
    console.log("TO value:", value.target.valueAsNumber)
    if (value.target.valueAsNumber) {
      this.toTime = value.target.valueAsNumber
    }
  }
  fetchUser() {
    this.user = "Developer"
  }


  // Called whenever frequency dropdown changes
  onFrequencyChange() {
    console.log("frequency changes mAIN");
    const today = new Date();
    this.fromDate = today.toISOString().split('T')[0];
    this.setStartDate();
    // this.updateCharts();
  }

  // Called when user picks a new fromDate
  onDateChange() {
    console.log("ondates changes");
    this.setStartDate();
    // this.updateCharts();
  }

  private setStartDate() {
    const start = new Date(this.fromDate);
    let end = new Date(start);

    switch (this.selectedFrequency) {
      case 'daily':
        end.setDate(start.getDate() - 1);
        break;
      case 'weekly':
        end.setDate(start.getDate() - 6);
        break;
      case 'monthly':
        end.setMonth(start.getMonth() - 1);
        break;
      case 'yearly':
        end.setFullYear(start.getFullYear() - 1);
        break;
    }

    // Format yyyy-MM-dd
    this.fromTime = end.getTime();
    console.log(" end.getTime():", this.fromTime)
  }


  updateCharts() {
    if (!this.fromDate || !this.toDate) return;

    console.log("start date", this.fromDate);
    console.log("end date", this.toDate);

    // Only call the first API
    this.eventsService.aggregateEvents({
      start_date: this.fromDate,
      end_date: this.toDate
    }).subscribe({
      next: (res) => {
        console.log('Aggregate events done:', res);

        // Bind the response directly to your template or process it
        this.apiResponse = res;
      },
      error: (err) => console.error('Error aggregating events:', err)
    });
  }
  onPageSelectChange(): void {
    console.log("Page variable changed to:", this.selectedPage);
    // Angular's change detection will automatically update the iframe source, 
    // triggering a reload of the Grafana panel.
}

  navigateToProduct() {
    this.router.navigate(['/products']);
  }

}
