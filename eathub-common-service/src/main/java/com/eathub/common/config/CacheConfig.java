package com.eathub.common.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.cache.CacheManager;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;
import java.util.concurrent.TimeUnit;

@Configuration
public class CacheConfig {

    @Configuration
    @ConditionalOnClass(name = {
            "com.github.ben-manes.caffeine.cache.Caffeine",
            "org.springframework.cache.caffeine.CaffeineCacheManager"
    })
    static class CaffeineCacheConfiguration {

        @Bean
        public CacheManager cacheManager() {
            org.springframework.cache.caffeine.CaffeineCacheManager manager =
                    new org.springframework.cache.caffeine.CaffeineCacheManager();
            manager.setCacheNames(List.of("restaurants", "homeFoods", "chefs"));
            manager.setCaffeine(com.github.benmanes.caffeine.cache.Caffeine.newBuilder()
                    .maximumSize(500)
                    .expireAfterWrite(5, TimeUnit.MINUTES));
            return manager;
        }
    }

    @Bean("cacheManager")
    @ConditionalOnMissingBean(CacheManager.class)
    public CacheManager fallbackCacheManager() {
        return new ConcurrentMapCacheManager("restaurants", "homeFoods", "chefs");
    }
}
