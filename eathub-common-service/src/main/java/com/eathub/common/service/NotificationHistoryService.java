package com.eathub.common.service;

import com.eathub.common.entity.Notification;
import com.eathub.common.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationHistoryService {

    private final NotificationRepository notificationRepository;

    @Transactional
    public Notification saveNotification(String userId, String title, String message, String type, String refId) {
        if (userId == null || userId.isEmpty()) return null;
        
        Notification notification = Notification.builder()
                .userId(userId)
                .title(title)
                .message(message)
                .type(type)
                .referenceId(refId)
                .isRead(false)
                .build();
        return notificationRepository.save(notification);
    }

    @Transactional
    public List<Notification> saveNotificationsBatch(List<String> userIds, String title, String message, String type, String refId) {
        if (userIds == null || userIds.isEmpty()) return List.of();
        List<Notification> batch = userIds.stream()
                .filter(id -> id != null && !id.isBlank())
                .distinct()
                .map(id -> Notification.builder()
                        .userId(id)
                        .title(title)
                        .message(message)
                        .type(type)
                        .referenceId(refId)
                        .isRead(false)
                        .build())
                .toList();
        if (batch.isEmpty()) return List.of();
        return notificationRepository.saveAll(batch);
    }

    @Transactional(readOnly = true)
    public List<Notification> getNotificationsForUser(String userId) {
        return notificationRepository.findTop50ByUserIdOrderByCreatedAtDesc(userId);
    }

    @Transactional
    public void markAsRead(String notificationId) {
        notificationRepository.findById(notificationId).ifPresent(n -> {
            n.setRead(true);
            notificationRepository.save(n);
        });
    }

    @Transactional
    public void markAllAsRead(String userId) {
        List<Notification> unread = notificationRepository.findTop50ByUserIdOrderByCreatedAtDesc(userId);
        unread.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(unread);
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(String userId) {
        return notificationRepository.countByUserIdAndIsReadFalse(userId);
    }

    @Transactional
    public void deleteNotification(String notificationId) {
        notificationRepository.deleteById(notificationId);
    }

    @Transactional
    public void deleteAllForUser(String userId) {
        List<Notification> all = notificationRepository.findTop50ByUserIdOrderByCreatedAtDesc(userId);
        notificationRepository.deleteAll(all);
    }
}
