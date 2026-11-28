package com.rojojun.familyshare.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.Optional;
import java.util.UUID;

public interface AppUserRepository extends JpaRepository<AppUserModel, UUID> {
    Optional<AppUserModel> findByAnonKey(String anonKey);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from app_user u where u.id = :id")
    Optional<AppUserModel> findByIdForUpdate(@Param("id") UUID id);
}
