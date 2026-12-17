package com.eathub.common.service;

import com.eathub.common.dto.MenuItemDTO;
import com.eathub.common.dto.MenuItemRequestDTO;
import com.eathub.common.dto.MenuResponseDTO;
import com.eathub.common.entity.MenuCategory;
import com.eathub.common.entity.MenuItem;
import com.eathub.common.entity.Offer;
import com.eathub.common.entity.Restaurant;
import com.eathub.common.repository.HomeFoodProviderRepository;
import com.eathub.common.repository.MenuCategoryRepository;
import com.eathub.common.repository.MenuItemRepository;
import com.eathub.common.repository.RestaurantRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MenuService {

    private final MenuItemRepository menuItemRepository;
    private final MenuCategoryRepository menuCategoryRepository;
    private final RestaurantRepository restaurantRepository;
    private final HomeFoodProviderRepository homeFoodProviderRepository;
    private final ImageStorageService imageStorageService;

    // ================= IMPORT MENU =================

    @Transactional
    @CacheEvict(value = {"restaurants", "homeFoods"}, allEntries = true)
    public void importMenu(List<MenuCategory> categories) {
        for (MenuCategory category : categories) {

            String resId = category.getRestaurant().getId();
            Restaurant managedRestaurant = restaurantRepository.findById(resId)
                    .orElseThrow(() -> new RuntimeException("Restaurant not found: " + resId));

            category.setRestaurant(managedRestaurant);

            if (category.getItems() != null) {
                category.getItems().forEach(item -> {
                    item.setCategory(category);
                    item.setRestaurant(managedRestaurant);

                    if (item.getIsSpecial() == null)
                        item.setIsSpecial(false);
                    if (item.getStatus() == null)
                        item.setStatus("Available");
                });
            }
        }

        menuCategoryRepository.saveAll(categories);
    }

    // ================= ADD RESTAURANT ITEM =================

    @Transactional
    @CacheEvict(value = {"restaurants", "homeFoods"}, allEntries = true)
    public MenuItemDTO addMenuItem(MenuItemRequestDTO request) {

        MenuCategory category = menuCategoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new RuntimeException("Category not found"));

        MenuItem item = MenuItem.builder()
                .name(request.getName())
                .description(request.getDescription())
                .price(request.getPrice())
                .category(category)
                .restaurant(category.getRestaurant())
                .isSpecial(false)
                .status("ACTIVE")
                .build();

        return mapToDTO(menuItemRepository.save(item));
    }

    // ================= FETCH =================

    @Transactional(readOnly = true)
    public List<MenuItemDTO> getItemsByCategory(String restaurantId, String title) {
        return menuItemRepository
                .findByRestaurantIdAndCategory_TitleIgnoreCase(restaurantId, title)
                .stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<MenuItemDTO> getItemsByRestaurant(String restaurantId) {
        return menuItemRepository
                .findByRestaurantId(restaurantId)
                .stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<MenuItemDTO> getItemsByHomeFood(String homeFoodId) {
        return menuItemRepository
                .findByHomeFood_Id(homeFoodId)
                .stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<MenuItemDTO> getItemsOnOffer(String offerType) {
        return menuItemRepository.findActiveItemsOnOffer(offerType).stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<com.eathub.common.dto.MenuCategoryDTO> getGroupedMenu(String providerId, String type) {
        List<MenuItem> items;
        if ("restaurant".equalsIgnoreCase(type)) {
            items = menuItemRepository.findByRestaurantId(providerId);
        } else {
            items = menuItemRepository.findByHomeFood_Id(providerId);
        }

        return items.stream()
                .filter(item -> item.getStatus() == null || !"Out of Stock".equalsIgnoreCase(item.getStatus().trim()))
                .collect(Collectors.groupingBy(
                        item -> item.getCategory() != null ? item.getCategory().getTitle() : "Uncategorized",
                        Collectors.mapping(this::mapToDTO, Collectors.toList())))
                .entrySet().stream()
                .map(entry -> com.eathub.common.dto.MenuCategoryDTO.builder()
                        .title(entry.getKey())
                        .items(entry.getValue())
                        .build())
                .collect(Collectors.toList());
    }

    // ================= UPDATE =================
    @Transactional
    @CacheEvict(value = {"restaurants", "homeFoods"}, allEntries = true)
    public MenuItemDTO update(String id, MenuItemRequestDTO dto) {

        MenuItem item = menuItemRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Menu item not found"));

        item.setName(dto.getName());
        item.setDescription(dto.getDescription());
        item.setPrice(dto.getPrice());
        item.setIsSpecial(dto.getIsSpecial());
        item.setStatus(dto.getStatus());
        if (dto.getImageUrl() != null) {
            item.setImageId(imageStorageService.storeImageIfBase64(dto.getImageUrl()));
        }

        if (dto.getCategoryName() != null && !dto.getCategoryName().isBlank()) {
            String categoryTitle = dto.getCategoryName().trim();
            if (item.getRestaurant() != null) {
                MenuCategory category = menuCategoryRepository
                        .findByRestaurant_IdAndTitleIgnoreCase(item.getRestaurant().getId(), categoryTitle)
                        .orElseGet(() -> menuCategoryRepository.save(MenuCategory.builder()
                                .title(categoryTitle)
                                .restaurant(item.getRestaurant())
                                .build()));
                item.setCategory(category);
            } else if (item.getHomeFood() != null) {
                MenuCategory category = menuCategoryRepository
                        .findByHomeFoodProvider_IdAndTitleIgnoreCase(item.getHomeFood().getId(), categoryTitle)
                        .orElseGet(() -> menuCategoryRepository.save(MenuCategory.builder()
                                .title(categoryTitle)
                                .homeFoodProvider(item.getHomeFood())
                                .build()));
                item.setCategory(category);
            }
        }

        // Handle Offer Update
        if (dto.getIsOnOffer() != null) {
            Offer offer = item.getOffer();
            if (offer == null) {
                offer = Offer.builder()
                        .menuItem(item)
                        .isActive(dto.getIsOnOffer())
                        .build();
                item.setOffer(offer);
            }
            
            offer.setMenuItem(item);
            offer.setIsActive(dto.getIsOnOffer());
            offer.setType(dto.getOfferType());
            offer.setValue(dto.getOfferValue());
            offer.setDescription(dto.getOfferDescription());
            offer.setMetaData(dto.getOfferMetaData());

            try {
                if (dto.getOfferStartDate() != null && !dto.getOfferStartDate().isEmpty())
                    offer.setStartDate(java.time.LocalDate.parse(dto.getOfferStartDate()));
                if (dto.getOfferEndDate() != null && !dto.getOfferEndDate().isEmpty())
                    offer.setEndDate(java.time.LocalDate.parse(dto.getOfferEndDate()));
                if (dto.getOfferStartTime() != null && !dto.getOfferStartTime().isEmpty())
                    offer.setStartTime(java.time.LocalTime.parse(dto.getOfferStartTime()));
                if (dto.getOfferEndTime() != null && !dto.getOfferEndTime().isEmpty())
                    offer.setEndTime(java.time.LocalTime.parse(dto.getOfferEndTime()));
            } catch (Exception e) {
                // Ignore parse errors for now or handle gracefully
            }
        }

        return mapToDTO(menuItemRepository.save(item));
    }

    @Transactional
    @CacheEvict(value = {"restaurants", "homeFoods"}, allEntries = true)
    public void updateFeatured(String id, Boolean isSpecial) {
        MenuItem item = menuItemRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Menu item not found"));
        item.setIsSpecial(isSpecial);
        menuItemRepository.save(item);
    }

    @Transactional
    @CacheEvict(value = {"restaurants", "homeFoods"}, allEntries = true)
    public void updateStatus(String id, String status) {
        MenuItem item = menuItemRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Menu item not found"));
        item.setStatus(status);
        menuItemRepository.save(item);
    }

    @Transactional
    @CacheEvict(value = {"restaurants", "homeFoods"}, allEntries = true)
    public void delete(String id) {
        menuItemRepository.deleteById(id);
    }

    // ================= MAPPERS =================

    public MenuItemDTO mapToDTO(MenuItem item) {
        MenuItemDTO dto = MenuItemDTO.builder()
                .id(item.getId())
                .name(item.getName())
                .description(item.getDescription())
                .price(item.getPrice())
                .category(item.getCategory() != null ? item.getCategory().getTitle() : null)
                .status(item.getStatus())
                .isSpecial(item.getIsSpecial())
                .imageId(item.getImageId())
                .build();

        if (item.getOffer() != null) {
            Offer offer = item.getOffer();
            dto.setIsOnOffer(offer.getIsActive());
            dto.setOfferType(offer.getType());
            dto.setOfferValue(offer.getValue());
            dto.setOfferDescription(offer.getDescription());
            dto.setOfferStartDate(offer.getStartDate() != null ? offer.getStartDate().toString() : null);
            dto.setOfferEndDate(offer.getEndDate() != null ? offer.getEndDate().toString() : null);
            dto.setOfferStartTime(offer.getStartTime() != null ? offer.getStartTime().toString() : null);
            dto.setOfferEndTime(offer.getEndTime() != null ? offer.getEndTime().toString() : null);
            dto.setOfferMetaData(offer.getMetaData());
        } else {
            dto.setIsOnOffer(false);
        }

        if (item.getRestaurant() != null) {
            dto.setProviderId(item.getRestaurant().getId());
            dto.setProviderName(item.getRestaurant().getName());
            dto.setProviderType("restaurant");
            dto.setProviderSlug(item.getRestaurant().getSlug());
        } else if (item.getHomeFood() != null) {
            dto.setProviderId(item.getHomeFood().getId());
            dto.setProviderName(item.getHomeFood().getBrandName());
            dto.setProviderType("home-food");
            dto.setProviderSlug(item.getHomeFood().getSlug());
        }
        return dto;
    }

    private MenuResponseDTO mapToResponse(MenuItem item) {

        MenuResponseDTO.MenuResponseDTOBuilder builder = MenuResponseDTO.builder()
                .id(item.getId())
                .name(item.getName())
                .description(item.getDescription())
                .price(item.getPrice())
                .status(item.getStatus())
                .isSpecial(item.getIsSpecial())
                .category(item.getCategory() != null ? item.getCategory().getTitle() : null);

        if (item.getRestaurant() != null) {
            builder.providerId(item.getRestaurant().getId())
                    .providerName(item.getRestaurant().getName())
                    .providerType("RESTAURANT");
        } else if (item.getHomeFood() != null) {
            builder.providerId(item.getHomeFood().getId())
                    .providerName(item.getHomeFood().getBrandName())
                    .providerType("HOMEFOOD");
        }

        return builder.build();
    }
}