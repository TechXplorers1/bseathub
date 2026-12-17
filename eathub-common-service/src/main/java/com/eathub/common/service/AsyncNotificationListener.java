package com.eathub.common.service;

import com.eathub.common.event.NotificationPushEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Dispatches Firebase Cloud Messaging notifications asynchronously after the
 * originating database transaction commits, keeping HikariCP connections free.
 */
@Component
@RequiredArgsConstructor
public class AsyncNotificationListener {

    private final FirebaseService firebaseService;

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onNotificationPush(NotificationPushEvent event) {
        firebaseService.sendNotification(
                event.fcmToken(),
                event.title(),
                event.body(),
                event.data()
        );
    }
}
