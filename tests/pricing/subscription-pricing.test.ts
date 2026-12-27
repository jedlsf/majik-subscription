import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { quoteSubscriptionPricing, type SubscriptionPricing } from "../../src/core/pricing/subscription-pricing.js";

const php = (value:number) => MajikMoney.fromMajor(value,"PHP");

describe("subscription pricing", () => {
  it("combines a base fee, volume seat tier and selected add-on", () => {
    const pricing:SubscriptionPricing = {
      currency:"PHP",interval:{unit:"month",count:1},
      components:[
        {id:"base",name:"Platform",kind:"fixed",amount:php(499)},
        {id:"seats",name:"Seats",kind:"tiered",mode:"volume",unit:"seat",tiers:[
          {upToQuantity:5,unitPrice:php(99)},{upToQuantity:null,unitPrice:php(89)}
        ]}
      ],
      addOns:[{id:"storage",name:"Storage",components:[
        {id:"storage-monthly",name:"Storage",kind:"fixed",amount:php(199)}
      ]}]
    };
    const quote=quoteSubscriptionPricing(pricing,{quantities:{seats:7},addOns:[{id:"storage",quantity:1}]});
    expect(quote.recurringTotal.toMajor()).toBe(1321);
    expect(quote.oneTimeTotal.toMajor()).toBe(0);
    expect(quote.total.toMajor()).toBe(1321);
  });

  it("prices graduated tiers progressively and separates one-time fees", () => {
    const quote=quoteSubscriptionPricing({
      currency:"PHP",interval:{unit:"month",count:1},
      components:[
        {id:"api",name:"API usage",kind:"tiered",mode:"graduated",unit:"1k",tiers:[
          {upToQuantity:10,unitPrice:php(10)},{upToQuantity:20,unitPrice:php(8)},{upToQuantity:null,unitPrice:php(5)}
        ]},
        {id:"setup",name:"Setup",kind:"fixed",amount:php(500),charge:"one-time"}
      ]
    },{quantities:{api:25}});
    expect(quote.recurringTotal.toMajor()).toBe(205);
    expect(quote.oneTimeTotal.toMajor()).toBe(500);
    expect(quote.total.toMajor()).toBe(705);
  });

  it("uses serializable extension configuration with runtime callbacks", () => {
    const quote=quoteSubscriptionPricing({
      currency:"PHP",interval:{unit:"month",count:1},
      components:[{id:"custom",name:"Compute",kind:"extension",extensionKey:"compute",configuration:{factor:2}}]
    },{quantities:{custom:3}},{compute:({quantity,configuration})=>php(quantity*Number(configuration.factor)*10)});
    expect(quote.recurringTotal.toMajor()).toBe(60);
  });

  it("rejects a price in the wrong currency", () => {
    expect(()=>quoteSubscriptionPricing({
      currency:"PHP",interval:{unit:"month",count:1},
      components:[{id:"base",name:"Base",kind:"fixed",amount:MajikMoney.fromMajor(100,"USD")}]
    })).toThrow(/currency/i);
  });
});
