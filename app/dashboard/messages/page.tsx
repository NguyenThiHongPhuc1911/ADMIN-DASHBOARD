"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Search, Send, Image as ImageIcon, Paperclip, MessageCircle, AtSign, Video } from "lucide-react";

// Mock Data: Danh sách hội thoại
const conversations = [
  { id: 1, name: "Trần Minh Châu", message: "Cho mình hỏi iPhone 15 Pro Max còn màu Titan không?", time: "10:24", unread: 2, channel: "Facebook", icon: MessageCircle, color: "text-blue-600 bg-blue-100" },
  { id: 2, name: "Nguyễn Lê Khang", message: "Shop check hộ mình đơn hàng DH-8492 nhé.", time: "09:15", unread: 0, channel: "Zalo", icon: MessageCircle, color: "text-sky-600 bg-sky-100" },
  { id: 3, name: "Bảo Thy (Reviewer)", message: "Mình muốn hợp tác quay video review sản phẩm.", time: "Hôm qua", unread: 1, channel: "TikTok", icon: Video, color: "text-slate-900 dark:text-slate-100 bg-slate-200" },
  { id: 4, name: "Hoàng Oanh", message: "Tai nghe đợt trước mua bị rè 1 bên rồi shop ơi.", time: "Hôm qua", unread: 0, channel: "Instagram", icon: AtSign, color: "text-pink-600 bg-pink-100" },
];

export default function MessagesPage() {
  /// 1. Biến lưu từ khóa tìm kiếm
  const [searchChat, setSearchChat] = useState("");

  // 2. Hàm lọc: Tìm theo Tên khách hàng hoặc Nội dung tin nhắn
  const filteredConversations = conversations.filter((chat) => {
    const query = searchChat.toLowerCase();
    return (
      chat.name.toLowerCase().includes(query) ||
      chat.message.toLowerCase().includes(query)
    );
  });
  return (
    <div className="p-6 h-[calc(100vh-4rem)] flex flex-col">
      <div className="mb-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Tin nhắn Đa kênh</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Tập trung hội thoại từ Facebook, Zalo, Instagram, TikTok về một nơi.</p>
      </div>

      {/* Box chứa toàn bộ khung chat */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm overflow-hidden flex">

        {/* CỘT TRÁI: DANH SÁCH HỘI THOẠI */}
        <div className="w-1/3 border-r border-slate-200 dark:border-slate-700 flex flex-col bg-slate-50/50">
          <div className="p-4 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Tìm tên khách hàng, nội dung..."
                className="pl-9 bg-slate-50 dark:bg-slate-800/50"
                value={searchChat}
                onChange={(e) => setSearchChat(e.target.value)}
              />
            </div>
          </div>


          <ScrollArea className="flex-1">
            {filteredConversations.length > 0 ? (
              filteredConversations.map((chat) => (
                <div key={chat.id} className={`p-4 border-b border-slate-100 cursor-pointer transition-colors hover:bg-blue-50 ${chat.id === 1 ? 'bg-blue-50 border-l-4 border-l-blue-600' : 'border-l-4 border-l-transparent'}`}>
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar className="h-10 w-10">
                        <AvatarFallback className="font-bold text-slate-700 dark:text-slate-200 bg-slate-200">{chat.name.charAt(0)}</AvatarFallback>
                      </Avatar>
                      <div className={`absolute -bottom-1 -right-1 p-1 rounded-full ${chat.color}`}>
                        <chat.icon className="w-3 h-3" />
                      </div>
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <div className="flex justify-between items-center mb-1">
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{chat.name}</h4>
                        <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap ml-2">{chat.time}</span>
                      </div>
                      <p className={`text-xs truncate ${chat.unread > 0 ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'}`}>{chat.message}</p>
                    </div>
                    {chat.unread > 0 && (
                      <Badge className="bg-rose-500 hover:bg-rose-600 rounded-full h-5 w-5 flex items-center justify-center p-0">{chat.unread}</Badge>
                    )}
                  </div>
                </div>
              ))
            ) : (
              // HIỂN THỊ KHI KHÔNG TÌM THẤY TIN NHẮN NÀO
              <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                <MessageCircle className="w-8 h-8 mx-auto mb-3 text-slate-300" />
                <p className="text-sm">Không tìm thấy hội thoại nào khớp với "{searchChat}"</p>
              </div>
            )}
          </ScrollArea>
        </div>

        {/* CỘT PHẢI: KHUNG CHAT CHI TIẾT */}
        <div className="flex-1 flex flex-col bg-white dark:bg-slate-900">
          {/* Header của đoạn chat */}
          <div className="h-16 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between px-6 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <Avatar className="h-9 w-9">
                <AvatarFallback className="font-bold">TC</AvatarFallback>
              </Avatar>
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Trần Minh Châu</h3>
                <p className="text-xs text-blue-600 flex items-center gap-1">
                  <MessageCircle className="w-3 h-3" /> Facebook Messenger
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm">Tạo đơn hàng ngay</Button>
          </div>

          {/* Nội dung chat */}
          <ScrollArea className="flex-1 p-6 bg-slate-50/50">
            <div className="space-y-6">
              {/* Tin nhắn của khách */}
              <div className="flex gap-3">
                <Avatar className="h-8 w-8"><AvatarFallback>TC</AvatarFallback></Avatar>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 rounded-lg rounded-tl-none max-w-[70%] shadow-sm">
                  <p className="text-sm text-slate-800 dark:text-slate-200">Shop ơi, cho mình hỏi iPhone 15 Pro Max bản 256GB còn màu Titan tự nhiên không ạ?</p>
                  <span className="text-[10px] text-slate-400 mt-1 block">10:22 AM</span>
                </div>
              </div>
              <div className="flex gap-3">
                <Avatar className="h-8 w-8"><AvatarFallback>TC</AvatarFallback></Avatar>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 rounded-lg rounded-tl-none max-w-[70%] shadow-sm">
                  <p className="text-sm text-slate-800 dark:text-slate-200">Với lại mua kèm sạc thì có được giảm giá không?</p>
                  <span className="text-[10px] text-slate-400 mt-1 block">10:24 AM</span>
                </div>
              </div>
              {/* Chỗ để hiển thị tin nhắn nhân viên trả lời (sẽ hiện ở bên phải) */}
            </div>
          </ScrollArea>

          {/* Khung gõ tin nhắn */}
          <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-end gap-2 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-200 dark:border-slate-700 focus-within:ring-1 focus-within:ring-blue-500 transition-shadow">
              <Button variant="ghost" size="icon" className="text-slate-400 hover:text-slate-600 dark:text-slate-300 flex-shrink-0 h-9 w-9">
                <ImageIcon className="h-5 w-5" />
              </Button>
              <Button variant="ghost" size="icon" className="text-slate-400 hover:text-slate-600 dark:text-slate-300 flex-shrink-0 h-9 w-9">
                <Paperclip className="h-5 w-5" />
              </Button>
              <Textarea
                placeholder="Nhập tin nhắn trả lời..."
                className="min-h-[40px] max-h-[120px] bg-transparent border-0 focus-visible:ring-0 shadow-none resize-none px-2 py-2 text-sm"
                rows={1}
              />
              <Button className="bg-blue-600 hover:bg-blue-700 text-white flex-shrink-0 h-9 w-9 p-0 rounded-md">
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
