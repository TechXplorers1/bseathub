package com.eathub.common.service;

import com.eathub.common.dto.HomeFoodProfileUpdateDTO;
import com.eathub.common.dto.HomeFoodRequestDTO;
import com.eathub.common.dto.HomeFoodResponseDTO;
import com.eathub.common.dto.HomeFoodSummaryProjection;
import com.eathub.common.dto.MenuCategoryDTO;
import com.eathub.common.dto.MenuItemDTO;
import com.eathub.common.dto.MenuItemRequestDTO;
import com.eathub.common.entity.*;
import com.eathub.common.repository.*;
import lombok.RequiredArgsConstructor;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class HomeFoodService {

    private final HomeFoodProviderRepository repository;
    private final HomeFoodAddressRepository addressRepository;
    private final HomeFoodLegalProfileRepository legalProfileRepository;
    private final UserRepository userRepository;
    private final MenuCategoryRepository menuCategoryRepository;
    private final MenuItemRepository menuItemRepository;
    private final ImageStorageService imageStorageService;

    @Transactional(readOnly = true)
    @Cacheable(value = "homeFoods", unless = "#result == null || #result.isEmpty()")
    public List<HomeFoodResponseDTO> getAllHomeFoods() {
        return repository.findAllForSummary()
                .stream()
                .map(this::mapSummaryToDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public HomeFoodResponseDTO getHomeFoodById(String id) {
        HomeFoodProvider p = repository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Provider not found"));
        List<MenuCategory> categories = menuCategoryRepository.findByHomeFoodIdWithItems(p.getId());
        return mapToDTO(p, categories);
    }

    @Transactional(readOnly = true)
    @Cacheable(value = "homeFoods", key = "#slug")
    public HomeFoodResponseDTO getHomeFoodBySlug(String slug) {
        HomeFoodProvider p = repository.findBySlug(slug)
                .or(() -> repository.findByIdWithDetails(slug))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Home food provider not found with slug or ID: " + slug));
        List<MenuCategory> categories = menuCategoryRepository.findByHomeFoodIdWithItems(p.getId());
        return mapToDTO(p, categories);
    }

    @Transactional
    @CacheEvict(value = "homeFoods", allEntries = true)
    public HomeFoodResponseDTO registerHomeFoodProvider(HomeFoodRequestDTO dto) {
        User owner = userRepository.findById(dto.getOwnerId())
                .orElseThrow(() -> new RuntimeException("User not found with ID: " + dto.getOwnerId()));

        HomeFoodProvider provider = HomeFoodProvider.builder()
                .brandName(dto.getBrandName())
                .slug(dto.getSlug())
                .foodType(dto.getFoodType())
                .description(dto.getDescription())
                .imageId(dto.getImageId() != null ? imageStorageService.storeImageIfBase64(dto.getImageId()) : "home-food-default")
                .rating(5.0)
                .reviewsCount(0)
                .isActive(true)
                .owner(owner)
                .operationalStatus("OPEN")
                .build();

        return mapToDTO(repository.save(provider));
    }

    @Transactional
    @CacheEvict(value = "homeFoods", allEntries = true)
    public HomeFoodResponseDTO updateProfile(String id, HomeFoodProfileUpdateDTO dto) {
        HomeFoodProvider p = repository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Provider not found"));

        if (dto.getName() != null) p.setBrandName(dto.getName());
        if (dto.getDescription() != null) p.setDescription(dto.getDescription());
        if (dto.getFoodType() != null) p.setFoodType(dto.getFoodType());
        if (dto.getIsActive() != null) p.setIsActive(dto.getIsActive());
        if (dto.getImageId() != null) {
            p.setImageId(imageStorageService.storeImageIfBase64(dto.getImageId()));
        }
        if (dto.getCoverImageId() != null) p.setCoverImageId(imageStorageService.storeImageIfBase64(dto.getCoverImageId()));
        if (dto.getWorkingHours() != null) p.setWorkingHours(dto.getWorkingHours());
        
        if (dto.getOperationalStatus() != null) {
            p.setOperationalStatus(dto.getOperationalStatus());
            p.setIsActive("OPEN".equalsIgnoreCase(dto.getOperationalStatus()));
        }

        // Expansion
        if (dto.getFullName() != null) p.setFullName(dto.getFullName());
        if (dto.getContactNumber() != null) p.setContactNumber(dto.getContactNumber());
        if (dto.getCountryCode() != null) p.setCountryCode(dto.getCountryCode());
        if (dto.getCuisines() != null) p.setCuisines(dto.getCuisines());
        if (dto.getSpecialtyDishes() != null) p.setSpecialtyDishes(dto.getSpecialtyDishes());
        if (dto.getDeliveryAvailability() != null) p.setDeliveryAvailability(dto.getDeliveryAvailability());

        // Sync User owner display name & phone consistently with Restaurant/Chef services
        User owner = p.getOwner();
        if (owner != null) {
            String updatedDisplayName = (dto.getName() != null && !dto.getName().isBlank())
                    ? dto.getName()
                    : dto.getFullName();
            if (updatedDisplayName != null && !updatedDisplayName.isBlank()) {
                owner.setName(updatedDisplayName);
            }
            if (dto.getContactNumber() != null && !dto.getContactNumber().isBlank()) {
                owner.setPhone(dto.getContactNumber());
            }
            userRepository.save(owner);
        }

        return mapToDTO(repository.save(p), menuCategoryRepository.findByHomeFoodIdWithItems(p.getId()));
    }

    @Transactional
    @CacheEvict(value = "homeFoods", allEntries = true)
    public HomeFoodResponseDTO updateAddress(String id, HomeFoodProfileUpdateDTO dto) {
        HomeFoodProvider p = repository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Provider not found"));

        HomeFoodAddress addr = addressRepository.findByHomeFoodProvider_Id(id).orElse(null);
        if (addr == null) {
            addr = new HomeFoodAddress();
            addr.setHomeFoodProvider(p);
        }

        if (dto.getAddressLine1() != null) addr.setAddressLine1(dto.getAddressLine1());
        if (dto.getAddressLine2() != null) addr.setAddressLine2(dto.getAddressLine2());
        if (dto.getCity() != null) addr.setCity(dto.getCity());
        if (dto.getState() != null) addr.setState(dto.getState());
        if (dto.getPostalCode() != null) addr.setPostalCode(dto.getPostalCode());
        if (dto.getCountry() != null) addr.setCountry(dto.getCountry());
        if (dto.getLatitude() != null) addr.setLatitude(dto.getLatitude());
        if (dto.getLongitude() != null) addr.setLongitude(dto.getLongitude());

        if (addr.getLatitude() == null || addr.getLongitude() == null) {
            double[] coords = DataMigrationService.resolveCityCoordinates(addr.getCity(), p.getId() != null ? p.getId().hashCode() : 0);
            addr.setLatitude(coords[0]);
            addr.setLongitude(coords[1]);
        }

        addressRepository.save(addr);
        p.setAddress(addr);
        return mapToDTO(repository.save(p), List.of());
    }

    @Transactional
    @CacheEvict(value = "homeFoods", allEntries = true)
    public HomeFoodResponseDTO updateLegal(String id, HomeFoodProfileUpdateDTO dto) {
        HomeFoodProvider p = repository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Provider not found"));

        HomeFoodLegalProfile legal = legalProfileRepository.findByHomeFoodProvider_Id(id).orElse(null);
        if (legal == null) {
            legal = new HomeFoodLegalProfile();
            legal.setHomeFoodProvider(p);
        }

        if (dto.getLegalBusinessName() != null) legal.setLegalBusinessName(dto.getLegalBusinessName());
        if (dto.getGstNumber() != null) legal.setGstNumber(dto.getGstNumber());
        if (dto.getPanNumber() != null) legal.setPanNumber(dto.getPanNumber());
        if (dto.getFssaiLicenseNumber() != null) legal.setFssaiLicenseNumber(dto.getFssaiLicenseNumber());
        if (dto.getBusinessType() != null) legal.setBusinessType(dto.getBusinessType());
        if (dto.getBankAccountHolderName() != null) legal.setBankAccountHolderName(dto.getBankAccountHolderName());
        if (dto.getBankAccountNumber() != null) legal.setBankAccountNumber(dto.getBankAccountNumber());
        if (dto.getBankIFSC() != null) legal.setBankIFSC(dto.getBankIFSC());
        if (dto.getBankName() != null) legal.setBankName(dto.getBankName());

        // Expansion
        if (dto.getIdProofType() != null) legal.setIdProofType(dto.getIdProofType());
        if (dto.getIdProofNumber() != null) legal.setIdProofNumber(dto.getIdProofNumber());
        if (dto.getIdProofUrl() != null) legal.setIdProofUrl(imageStorageService.storeImageIfBase64(dto.getIdProofUrl()));

        legalProfileRepository.save(legal);
        return mapToDTO(p, List.of());
    }

    @Transactional
    @CacheEvict(value = "homeFoods", allEntries = true)
    public MenuItemDTO addDish(String providerId, MenuItemRequestDTO dto) {
        HomeFoodProvider provider = repository.findById(providerId.trim())
                .orElseThrow(() -> new RuntimeException("Provider not found"));

        MenuCategory category;
        if (dto.getCategoryId() != null && !dto.getCategoryId().isEmpty()) {
            category = menuCategoryRepository.findById(dto.getCategoryId())
                    .orElseThrow(() -> new RuntimeException("Category not found"));
        } else if (dto.getCategoryName() != null && !dto.getCategoryName().isEmpty()) {
            category = menuCategoryRepository.findByHomeFoodProvider_IdAndTitleIgnoreCase(provider.getId(), dto.getCategoryName())
                    .orElseGet(() -> {
                        MenuCategory newCat = MenuCategory.builder().title(dto.getCategoryName()).homeFoodProvider(provider).build();
                        return menuCategoryRepository.save(newCat);
                    });
        } else {
            throw new RuntimeException("Category must be provided");
        }

        MenuItem item = MenuItem.builder()
                .name(dto.getName())
                .description(dto.getDescription())
                .price(dto.getPrice())
                .category(category)
                .homeFood(provider)
                .status(dto.getStatus() != null ? dto.getStatus() : "Available")
                .isSpecial(Boolean.TRUE.equals(dto.getIsSpecial()))
                .imageId(imageStorageService.storeImageIfBase64(dto.getImageUrl()))
                .build();

        return mapMenuItem(menuItemRepository.save(item));
    }

    @Transactional(readOnly = true)
    public List<MenuItemDTO> getHomeFoodMenu(String providerId) {
        return menuItemRepository.findByHomeFoodIdEager(providerId.trim())
                .stream()
                .map(this::mapMenuItem)
                .collect(Collectors.toList());
    }

    public HomeFoodResponseDTO mapSummaryToDTO(HomeFoodSummaryProjection s) {
        HomeFoodResponseDTO dto = new HomeFoodResponseDTO();
        dto.setId(s.id());
        dto.setOwnerId(s.ownerId());
        dto.setName(s.brandName());
        dto.setDescription(s.description());
        dto.setFoodType(s.foodType());
        dto.setSlug(s.slug());
        dto.setRating(s.rating());
        dto.setCuisine(s.cuisines());
        dto.setReviews(s.reviewsCount());
        dto.setDeliveryTime(s.avgDeliveryTime() != null ? s.avgDeliveryTime() : 30);
        dto.setDeliveryFee(s.baseDeliveryFee() != null ? s.baseDeliveryFee() : 0.0);
        dto.setIsActive(s.isActive());
        dto.setOperationalStatus(s.operationalStatus());
        dto.setWorkingHours(s.workingHours());
        dto.setImageId(s.imageId());
        dto.setCoverImageId(s.coverImageId());
        dto.setFullName(s.fullName());
        dto.setCuisines(s.cuisines());
        dto.setSpecialtyDishes(s.specialtyDishes());
        dto.setDeliveryAvailability(s.deliveryAvailability());
        dto.setAddressLine1(s.addressLine1());
        dto.setAddressLine2(s.addressLine2());
        dto.setCity(s.city());
        dto.setState(s.state());
        dto.setPostalCode(s.postalCode());
        dto.setCountry(s.country());
        dto.setLatitude(s.latitude());
        dto.setLongitude(s.longitude());
        return dto;
    }

    public HomeFoodResponseDTO mapSummaryEntityToDTO(HomeFoodProvider p) {
        HomeFoodResponseDTO dto = new HomeFoodResponseDTO();
        dto.setId(p.getId());
        if (p.getOwner() != null) {
            dto.setOwnerId(p.getOwner().getId());
        }
        dto.setName(p.getBrandName());
        dto.setDescription(p.getDescription());
        dto.setFoodType(p.getFoodType());
        dto.setSlug(p.getSlug());
        dto.setRating(p.getRating());
        dto.setReviews(p.getReviewsCount());
        dto.setIsActive(p.getIsActive());
        dto.setOperationalStatus(p.getOperationalStatus());
        dto.setWorkingHours(p.getWorkingHours());
        dto.setImageId(p.getImageId());
        dto.setCoverImageId(p.getCoverImageId());
        dto.setCuisine(p.getCuisines());
        dto.setDeliveryTime(p.getAvgDeliveryTime() != null ? p.getAvgDeliveryTime() : 30);
        dto.setDeliveryFee(p.getBaseDeliveryFee() != null ? p.getBaseDeliveryFee() : 0.0);
        dto.setFullName(p.getFullName());
        dto.setCuisines(p.getCuisines());
        dto.setSpecialtyDishes(p.getSpecialtyDishes());
        dto.setDeliveryAvailability(p.getDeliveryAvailability());
        if (p.getAddress() != null) {
            HomeFoodAddress a = p.getAddress();
            dto.setAddressLine1(a.getAddressLine1());
            dto.setAddressLine2(a.getAddressLine2());
            dto.setCity(a.getCity());
            dto.setState(a.getState());
            dto.setPostalCode(a.getPostalCode());
            dto.setCountry(a.getCountry());
            dto.setLatitude(a.getLatitude());
            dto.setLongitude(a.getLongitude());
        }
        return dto;
    }

    public HomeFoodResponseDTO mapToDTO(HomeFoodProvider p) {
        return mapToDTO(p, p.getCategories() != null ? List.copyOf(p.getCategories()) : null);
    }

    public HomeFoodResponseDTO mapToDTO(HomeFoodProvider p, List<MenuCategory> categories) {
        HomeFoodResponseDTO dto = new HomeFoodResponseDTO();
        dto.setId(p.getId());
        if (p.getOwner() != null) {
            dto.setOwnerId(p.getOwner().getId());
        }
        dto.setName(p.getBrandName());
        dto.setDescription(p.getDescription());
        dto.setFoodType(p.getFoodType());
        dto.setSlug(p.getSlug());
        dto.setRating(p.getRating());
        dto.setReviews(p.getReviewsCount());
        dto.setIsActive(p.getIsActive());
        dto.setOperationalStatus(p.getOperationalStatus());
        dto.setWorkingHours(p.getWorkingHours());
        dto.setImageId(p.getImageId());
        dto.setCoverImageId(p.getCoverImageId());
        dto.setCuisine(p.getCuisines());
        dto.setDeliveryTime(p.getAvgDeliveryTime() != null ? p.getAvgDeliveryTime() : 30);
        dto.setDeliveryFee(p.getBaseDeliveryFee() != null ? p.getBaseDeliveryFee() : 0.0);

        if (p.getAddress() != null) {
            HomeFoodAddress a = p.getAddress();
            dto.setAddressLine1(a.getAddressLine1());
            dto.setAddressLine2(a.getAddressLine2());
            dto.setCity(a.getCity());
            dto.setState(a.getState());
            dto.setPostalCode(a.getPostalCode());
            dto.setCountry(a.getCountry());
            dto.setLatitude(a.getLatitude());
            dto.setLongitude(a.getLongitude());
        }
        if (p.getLegalProfile() != null) {
            HomeFoodLegalProfile l = p.getLegalProfile();
            dto.setLegalBusinessName(l.getLegalBusinessName());
            dto.setGstNumber(l.getGstNumber());
            dto.setPanNumber(l.getPanNumber());
            dto.setFssaiLicenseNumber(l.getFssaiLicenseNumber());
            dto.setBusinessType(l.getBusinessType());
            dto.setBankAccountHolderName(l.getBankAccountHolderName());
            dto.setBankAccountNumber(l.getBankAccountNumber());
            dto.setBankIFSC(l.getBankIFSC());
            dto.setBankName(l.getBankName());
            dto.setIdProofType(l.getIdProofType());
            dto.setIdProofNumber(l.getIdProofNumber());
            dto.setIdProofUrl(l.getIdProofUrl());
        }

        // Expansion fields from Provider
        dto.setFullName(p.getFullName());
        dto.setContactNumber(p.getContactNumber());
        dto.setCountryCode(p.getCountryCode());
        dto.setCuisines(p.getCuisines());
        dto.setSpecialtyDishes(p.getSpecialtyDishes());
        dto.setDeliveryAvailability(p.getDeliveryAvailability());

        if (categories != null) {
            dto.setMenuCategories(categories.stream()
                    .map(this::mapCategoryToDTO)
                    .collect(Collectors.toList()));
        }

        return dto;
    }

    private MenuCategoryDTO mapCategoryToDTO(MenuCategory cat) {
        return MenuCategoryDTO.builder()
                .id(cat.getId())
                .title(cat.getTitle())
                .items(cat.getItems() != null ? cat.getItems().stream()
                        .filter(i -> i.getStatus() == null || !"Out of Stock".equalsIgnoreCase(i.getStatus().trim()))
                        .map(this::mapMenuItem)
                        .collect(Collectors.toList()) : List.of())
                .build();
    }

    private MenuItemDTO mapMenuItem(MenuItem item) {
        MenuItemDTO.MenuItemDTOBuilder builder = MenuItemDTO.builder()
                .id(item.getId())
                .name(item.getName())
                .description(item.getDescription())
                .price(item.getPrice())
                .status(item.getStatus())
                .isSpecial(Boolean.TRUE.equals(item.getIsSpecial()))
                .imageId(item.getImageId())
                .category(item.getCategory() != null ? item.getCategory().getTitle() : "General")
                .providerId(item.getHomeFood() != null ? item.getHomeFood().getId() : null)
                .providerName(item.getHomeFood() != null ? item.getHomeFood().getBrandName() : null)
                .providerType("home-food")
                .providerSlug(item.getHomeFood() != null ? item.getHomeFood().getSlug() : null);

        if (item.getOffer() != null) {
            Offer offer = item.getOffer();
            builder.isOnOffer(offer.getIsActive());
            builder.offerType(offer.getType());
            builder.offerValue(offer.getValue());
            builder.offerDescription(offer.getDescription());
            builder.offerStartDate(offer.getStartDate() != null ? offer.getStartDate().toString() : null);
            builder.offerEndDate(offer.getEndDate() != null ? offer.getEndDate().toString() : null);
            builder.offerStartTime(offer.getStartTime() != null ? offer.getStartTime().toString() : null);
            builder.offerEndTime(offer.getEndTime() != null ? offer.getEndTime().toString() : null);
            builder.offerMetaData(offer.getMetaData());
        } else {
            builder.isOnOffer(false);
        }

        return builder.build();
    }
}