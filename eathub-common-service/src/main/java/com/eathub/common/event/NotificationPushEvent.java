package com.eathub.common.event;

import java.util.Map;

/**
 * Domain event published inside DB transactions so push notifications are
 * dispatched asynchronously only after the transaction commits.
 */
public record NotificationPushEvent(
        String fcmToken,
        String title,
        String body,
        Map<String, String> data
) {}
