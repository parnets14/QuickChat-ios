#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Script to update locale files with proper translations
Run this script from the QuickChatApp directory
"""

import json
import os

# Bengali translations
bn_translations = {
    "common": {
        "search": "অনুসন্ধান", "cancel": "বাতিল", "save": "সংরক্ষণ", "delete": "মুছুন",
        "edit": "সম্পাদনা", "send": "পাঠান", "back": "পিছনে", "next": "পরবর্তী",
        "done": "সম্পন্ন", "loading": "লোড হচ্ছে...", "error": "ত্রুটি", "success": "সফল",
        "yes": "হ্যাঁ", "no": "না", "ok": "ঠিক আছে", "close": "বন্ধ করুন",
        "submit": "জমা দিন", "confirm": "নিশ্চিত করুন", "continue": "চালিয়ে যান",
        "skip": "এড়িয়ে যান", "retry": "পুনরায় চেষ্টা করুন", "refresh": "রিফ্রেশ করুন",
        "view": "দেখুন", "share": "শেয়ার করুন", "download": "ডাউনলোড করুন",
        "upload": "আপলোড করুন", "select": "নির্বাচন করুন", "remove": "সরান",
        "add": "যোগ করুন", "update": "আপডেট করুন", "apply": "প্রয়োগ করুন",
        "filter": "ফিল্টার", "sort": "সাজান", "clear": "পরিষ্কার করুন",
        "all": "সব", "none": "কোনটিই নয়", "name": "নাম"
    },
    "auth": {
        "welcome": "স্বাগতম", "welcomeBack": "আবার স্বাগতম", "login": "লগইন",
        "logout": "লগআউট", "signup": "সাইন আপ", "register": "নিবন্ধন করুন",
        "email": "ইমেইল", "phone": "ফোন নম্বর", "password": "পাসওয়ার্ড",
        "confirmPassword": "পাসওয়ার্ড নিশ্চিত করুন", "forgotPassword": "পাসওয়ার্ড ভুলে গেছেন?",
