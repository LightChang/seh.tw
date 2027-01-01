---
clusterId: "evt_moc-events_6a6a32d426b32427d06042eb"
slug: "NTSO馬勒第五—水藍與國臺交"
title: "NTSO馬勒第五—水藍與國臺交"
category: "音樂"
categoryRaw: "1"
status: "scheduled"
popularity: 45
isFree: false
priceText: "100/300/500/800/1000/1500/2000"
ticketUrl: "https://www.opentix.life/program/2079146935256879105"
sessions: 
  - startAt: "2027-06-26T14:30:00+08:00"
    granularity: "datetime"
    endAt: "2027-06-26T16:30:00+08:00"
    onSales: true
    venueNameRaw: "新竹市文化局演藝廳音樂廳"
    city: "新竹市"
    district: "北區"
    address: "新竹市北區東大路二段17號"
    addressPrecision: "street"
    lat: 24.8116887
    lng: 120.9680989
    venueId: "ven_derived_新竹市文化局演藝廳音樂廳"
    venueSlug: "新竹市文化局演藝廳音樂廳"
  - startAt: "2027-06-27T14:30:00+08:00"
    granularity: "datetime"
    endAt: "2027-06-27T16:30:00+08:00"
    onSales: true
    venueNameRaw: "臺中國家歌劇院大劇院"
    city: "臺中市"
    district: "西屯區"
    address: "臺中市西屯區惠來路二段101號"
    addressPrecision: "street"
    lat: 24.1626492
    lng: 120.6403028
    venueId: "ven_derived_臺中國家歌劇院大劇院"
    venueSlug: "臺中國家歌劇院大劇院"
sources: 
  - id: "moc-events"
    recordId: "6a6a32d426b32427d06042eb"
    sourceName: "OPENTIX兩廳院文化生活"
    url: "https://www.opentix.life/program/2079146935256879105"
    provides: 
      - "title"
      - "categoryRaw"
      - "popularity"
      - "ticketUrl"
      - "sessions"
    rejected: 
      sourceUrl: "https://www.opentix.life/program/2079146935256879105"
  - id: "ntt-programs"
    recordId: "c-CYXJbNu3a28"
    sourceName: "臺中國家歌劇院 節目資料"
    url: "https://www.npac-ntt.org/program/events/c-CYXJbNu3a28"
    provides: 
      - "isFree"
      - "priceText"
      - "sourceUrl"
    rejected: 
      sessions: 
        - startAt: "2027-06-27"
          granularity: "date"
          endAt: "2027-06-27"
          venueNameRaw: "臺中國家歌劇院大劇院"
          lat: 24.162649
          lng: 120.640302
          city: "臺中市"
          district: "西屯區"
          address: "臺中市西屯區惠來路二段101號"
          addressPrecision: "street"
---
