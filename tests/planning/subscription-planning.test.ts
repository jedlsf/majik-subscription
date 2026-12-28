import { describe, expect, it } from "vitest";
import {
  calculateSubscriptionSubscriberMovement,
  normalizeSubscriptionPlanning,
  setSubscriptionForecast,
} from "../../src/core/planning/subscription-planning.js";

describe("subscription subscriber planning", () => {
  it("derives ending and average subscribers from explicit movement", () => {
    const planning = normalizeSubscriptionPlanning({
      forecasts: [{
        month: "2027-02",
        startingSubscribers: 101,
        newSubscribers: 3,
        churnedSubscribers: 2,
      }],
    });
    const movement = calculateSubscriptionSubscriberMovement(planning.forecasts[0]);
    expect(movement.startingSubscribers).toBe(101);
    expect(movement.newSubscribers).toBe(3);
    expect(movement.churnedSubscribers).toBe(2);
    expect(movement.endingSubscribers).toBe(102);
    expect(movement.averageActiveSubscribers).toBe(101.5);
    expect(movement.averageActiveSubscribersBasis).toBe("opening-closing-average");
    expect(movement.logoChurnRate).toBeCloseTo(2 / 101);
    expect(movement.subscriberGrowthRate).toBeCloseTo(1 / 101);
    expect(movement.basis).toBe("explicit-movement");
  });

  it("uses a caller-supplied average when available", () => {
    const movement = calculateSubscriptionSubscriberMovement({
      month: "2027-03",
      startingSubscribers: 100,
      newSubscribers: 20,
      churnedSubscribers: 10,
      averageActiveSubscribers: 107,
    });
    expect(movement.endingSubscribers).toBe(110);
    expect(movement.averageActiveSubscribers).toBe(107);
    expect(movement.averageActiveSubscribersBasis).toBe("caller-supplied");
  });

  it("derives churned subscribers from an expected rate using nearest-integer rounding", () => {
    const movement = calculateSubscriptionSubscriberMovement({
      month: "2027-04",
      startingSubscribers: 10,
      newSubscribers: 1,
      expectedChurnRate: 0.15,
    });
    expect(movement.churnedSubscribers).toBe(2);
    expect(movement.endingSubscribers).toBe(9);
    expect(movement.expectedChurnRate).toBe(0.15);
  });

  it("keeps the legacy activeSubscribers field as an average-only alias", () => {
    const movement = calculateSubscriptionSubscriberMovement({
      month: "2027-05",
      activeSubscribers: 250,
      newSubscribers: 30,
      churnedSubscribers: 8,
      expectedChurnRate: 0.03,
    });
    expect(movement.averageActiveSubscribers).toBe(250);
    expect(movement.averageActiveSubscribersBasis).toBe("legacy-activeSubscribers");
    expect(movement.startingSubscribers).toBeNull();
    expect(movement.endingSubscribers).toBeNull();
    expect(movement.logoChurnRate).toBeNull();
    expect(movement.basis).toBe("average-only");
  });

  it("rejects invalid subscriber movements and conflicting averages", () => {
    expect(() => normalizeSubscriptionPlanning({
      forecasts: [{ month: "2027-06", startingSubscribers: 1, churnedSubscribers: 2 }],
    })).toThrow(/cannot exceed startingSubscribers/i);
    expect(() => normalizeSubscriptionPlanning({
      forecasts: [{ month: "2027-06", startingSubscribers: 1, newSubscribers: 0.5 }],
    })).toThrow(/safe integer/i);
    expect(() => normalizeSubscriptionPlanning({
      forecasts: [{
        month: "2027-06",
        activeSubscribers: 10,
        averageActiveSubscribers: 11,
      }],
    })).toThrow(/must match/i);
  });

  it("sorts periods and replaces a forecast month deterministically", () => {
    const initial = normalizeSubscriptionPlanning({
      forecasts: [
        { month: "2027-02", startingSubscribers: 10 },
        { month: "2027-01", startingSubscribers: 8 },
      ],
    });
    const updated = setSubscriptionForecast(initial, {
      month: "2027-02",
      startingSubscribers: 20,
      newSubscribers: 2,
      churnedSubscribers: 1,
    });
    expect(updated.forecasts.map((entry) => entry.month)).toEqual(["2027-01", "2027-02"]);
    expect(calculateSubscriptionSubscriberMovement(updated.forecasts[1]).endingSubscribers).toBe(21);
  });
});
