/*M!999999\- enable the sandbox mode */ 
-- MariaDB dump 10.19  Distrib 10.11.11-MariaDB, for linux-systemd (x86_64)
--
-- Host: localhost    Database: brightside_cleaning
-- ------------------------------------------------------
-- Server version	10.11.11-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `brightside_cleaning`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `brightside_cleaning` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */;

USE `brightside_cleaning`;

--
-- Table structure for table `bookings`
--

DROP TABLE IF EXISTS `bookings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `bookings` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `ref` varchar(20) NOT NULL,
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) DEFAULT NULL,
  `status` enum('confirmed','completed','cancelled') NOT NULL DEFAULT 'confirmed',
  `payment_status` enum('unpaid','due','awaiting_transfer','paid') NOT NULL DEFAULT 'unpaid',
  `payment_method` enum('cash','etransfer','card') NOT NULL,
  `customer_name` varchar(80) NOT NULL,
  `customer_email` varchar(120) NOT NULL,
  `customer_phone` varchar(30) NOT NULL,
  `address` varchar(180) NOT NULL,
  `clean_date` date NOT NULL,
  `time_window` varchar(40) NOT NULL,
  `notes` varchar(500) NOT NULL DEFAULT '',
  `space_type` varchar(20) NOT NULL DEFAULT '',
  `size_band` varchar(10) NOT NULL DEFAULT '',
  `clean_type` varchar(20) NOT NULL DEFAULT '',
  `frequency` varchar(20) NOT NULL DEFAULT '',
  `extras` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`extras`)),
  `quote_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`quote_json`)),
  `subtotal_cents` int(10) unsigned NOT NULL DEFAULT 0,
  `tax_cents` int(10) unsigned NOT NULL DEFAULT 0,
  `total_cents` int(10) unsigned NOT NULL DEFAULT 0,
  `currency` char(3) NOT NULL DEFAULT 'CAD',
  `stripe_session_id` varchar(255) DEFAULT NULL,
  `payment_reference` varchar(255) DEFAULT NULL,
  `paid_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bookings_ref` (`ref`),
  KEY `idx_bookings_created_at` (`created_at`),
  KEY `idx_bookings_status` (`status`),
  KEY `idx_bookings_payment_status` (`payment_status`),
  KEY `idx_bookings_clean_date` (`clean_date`),
  KEY `idx_bookings_customer_email` (`customer_email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Cleaning service bookings';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bookings`
--

/*!40000 ALTER TABLE `bookings` DISABLE KEYS */;
/*!40000 ALTER TABLE `bookings` ENABLE KEYS */;

--
-- Table structure for table `contact_messages`
--

DROP TABLE IF EXISTS `contact_messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `contact_messages` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `ref` varchar(20) NOT NULL,
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) DEFAULT NULL,
  `status` enum('new','handled') NOT NULL DEFAULT 'new',
  `name` varchar(80) NOT NULL,
  `email` varchar(120) NOT NULL,
  `phone` varchar(30) NOT NULL DEFAULT '',
  `preferred_contact` varchar(20) NOT NULL DEFAULT 'email',
  `topic` varchar(30) NOT NULL,
  `space_size` varchar(30) NOT NULL DEFAULT 'unsure',
  `frequency` varchar(30) NOT NULL DEFAULT 'unsure',
  `timeline` varchar(30) NOT NULL DEFAULT 'flexible',
  `message` text NOT NULL,
  `delivery_channel` varchar(20) NOT NULL DEFAULT 'none',
  `delivery_status` varchar(40) NOT NULL DEFAULT 'not_configured',
  `delivered` tinyint(1) NOT NULL DEFAULT 0,
  `delivery_error` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_contact_messages_ref` (`ref`),
  KEY `idx_contact_messages_created_at` (`created_at`),
  KEY `idx_contact_messages_status` (`status`),
  KEY `idx_contact_messages_email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Contact form messages';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `contact_messages`
--

/*!40000 ALTER TABLE `contact_messages` DISABLE KEYS */;
INSERT INTO `contact_messages` (`id`, `ref`, `created_at`, `updated_at`, `status`, `name`, `email`, `phone`, `preferred_contact`, `topic`, `space_size`, `frequency`, `timeline`, `message`, `delivery_channel`, `delivery_status`, `delivered`, `delivery_error`) VALUES (1,'MSG-QD7QG','2026-12-26 19:44:50.168',NULL,'new','muhibullah mudaser','mahibullah.mudaser123@gmail.com','14373240653','phone','home','unsure','weekly','two-weeks','dsagfadhgard','none','not_configured',0,NULL),
(2,'MSG-EHZSQ','2026-12-26 19:45:17.317',NULL,'new','muhibullah mudaser','mahibullah.mudaser123@gmail.com','14373240653','phone','home','unsure','unsure','two-weeks','sdfgghear','none','not_configured',0,NULL),
(3,'MSG-VB9VB','2026-12-26 19:46:58.214',NULL,'new','muhibullah mudaser','mahibullah.mudaser123@gmail.com','14373240653','phone','home','unsure','weekly','two-weeks','fdsgdhbdgfh','none','not_configured',0,NULL),
(4,'MSG-UGBSE','2026-12-26 19:56:33.602',NULL,'new','muhibullah mudaser','mahibullah.mudaser123@gmail.com','14373240653','email','home','unsure','unsure','two-weeks','sdfgsgh','telegram','sent',1,NULL);
/*!40000 ALTER TABLE `contact_messages` ENABLE KEYS */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-26 20:56:19
