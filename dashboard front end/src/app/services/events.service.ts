import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class EventsService {
   private baseUrl = 'http://localhost:1995';

    constructor(private http: HttpClient) {}

     // Aggregate Events
  aggregateEvents(dates: { start_date: string; end_date: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/aggregate`, dates);
  }

  // Get Aggregated Events
  getAggregatedEvents(start: string, end: string): Observable<any> {
    const params = new HttpParams()
      .set('start_date', start)
      .set('end_date', end);
    return this.http.get(`${this.baseUrl}/aggregated-events`, { params });
  }
     // Products Summary
  getProductsSummary(): Observable<any> {
    return this.http.get(`${this.baseUrl}/policies/summary`);
  }

       // Products Summary
  getPoiciesMonthlySummary(): Observable<any> {
    return this.http.get(`${this.baseUrl}/policies/monthly`);
  }


}
