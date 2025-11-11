#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
根据歌曲名称获取歌词的接口
"""

import json
import requests
import sys
from typing import Optional, Dict, Any


class NeteaseLyricAPI:
    """网易云音乐歌词API客户端"""
    
    def __init__(self, config_path: str = "config.json"):
        """
        初始化API客户端
        
        Args:
            config_path: 配置文件路径
        """
        self.config = self._load_config(config_path)
        self.base_url = self.config["netease_api"]["base_url"]
        self.cookies = None
        
        # 如果需要登录，执行登录
        if self.config["netease_api"].get("need_login", False):
            self._login()
    
    def _load_config(self, config_path: str) -> Dict[str, Any]:
        """加载配置文件"""
        try:
            with open(config_path, 'r', encoding='utf-8') as f:
                return json.load(f)
        except FileNotFoundError:
            print(f"配置文件 {config_path} 不存在，使用默认配置")
            return {
                "netease_api": {
                    "base_url": "http://localhost:3000",
                    "need_login": False
                }
            }
    
    def _login(self) -> bool:
        """
        登录网易云音乐账号
        
        Returns:
            登录是否成功
        """
        phone = self.config["netease_api"].get("phone", "")
        password = self.config["netease_api"].get("password", "")
        email = self.config["netease_api"].get("email", "")
        
        if not phone and not email:
            print("警告: 配置文件中未设置账号信息，某些功能可能受限")
            return False
        
        # 尝试手机号登录
        if phone and password:
            login_url = f"{self.base_url}/login/cellphone"
            params = {
                "phone": phone,
                "password": password
            }
            try:
                response = requests.get(login_url, params=params)
                if response.status_code == 200:
                    data = response.json()
                    if data.get("code") == 200:
                        # 保存cookies
                        self.cookies = response.cookies
                        print("登录成功！")
                        return True
                    else:
                        print(f"登录失败: {data.get('msg', '未知错误')}")
            except Exception as e:
                print(f"登录请求失败: {e}")
        
        # 尝试邮箱登录
        if email and password:
            login_url = f"{self.base_url}/login"
            params = {
                "email": email,
                "password": password
            }
            try:
                response = requests.get(login_url, params=params)
                if response.status_code == 200:
                    data = response.json()
                    if data.get("code") == 200:
                        self.cookies = response.cookies
                        print("登录成功！")
                        return True
                    else:
                        print(f"登录失败: {data.get('msg', '未知错误')}")
            except Exception as e:
                print(f"登录请求失败: {e}")
        
        return False
    
    def search_song(self, song_name: str, limit: int = 10) -> Optional[Dict[str, Any]]:
        """
        搜索歌曲
        
        Args:
            song_name: 歌曲名称
            limit: 返回结果数量限制
            
        Returns:
            搜索结果，如果失败返回None
        """
        search_url = f"{self.base_url}/search"
        params = {
            "keywords": song_name,
            "type": 1,  # 1: 单曲
            "limit": limit
        }
        
        try:
            response = requests.get(search_url, params=params, cookies=self.cookies)
            if response.status_code == 200:
                data = response.json()
                if data.get("code") == 200:
                    return data.get("result", {})
                else:
                    print(f"搜索失败: {data.get('msg', '未知错误')}")
            else:
                print(f"请求失败，状态码: {response.status_code}")
        except Exception as e:
            print(f"搜索请求失败: {e}")
        
        return None
    
    def get_lyric(self, song_id: int) -> Optional[Dict[str, Any]]:
        """
        根据歌曲ID获取歌词
        
        Args:
            song_id: 歌曲ID
            
        Returns:
            歌词数据，如果失败返回None
        """
        lyric_url = f"{self.base_url}/lyric"
        params = {"id": song_id}
        
        try:
            response = requests.get(lyric_url, params=params, cookies=self.cookies)
            if response.status_code == 200:
                data = response.json()
                if data.get("code") == 200:
                    return data
                else:
                    print(f"获取歌词失败: {data.get('msg', '未知错误')}")
            else:
                print(f"请求失败，状态码: {response.status_code}")
        except Exception as e:
            print(f"获取歌词请求失败: {e}")
        
        return None
    
    def get_lyric_by_name(self, song_name: str, artist_name: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """
        根据歌曲名称获取歌词
        
        Args:
            song_name: 歌曲名称
            artist_name: 可选，歌手名称，用于更精确匹配
            
        Returns:
            包含歌词信息的字典，格式如下:
            {
                "song_id": 歌曲ID,
                "song_name": 歌曲名称,
                "artist": 歌手名称,
                "lyric": 歌词文本,
                "tlyric": 翻译歌词（如果有）,
                "klyric": 音译歌词（如果有）
            }
        """
        # 搜索歌曲
        search_result = self.search_song(song_name)
        if not search_result:
            print(f"未找到歌曲: {song_name}")
            return None
        
        songs = search_result.get("songs", [])
        if not songs:
            print(f"未找到歌曲: {song_name}")
            return None
        
        # 如果提供了歌手名称，尝试精确匹配
        selected_song = None
        if artist_name:
            for song in songs:
                artists = song.get("ar", [])
                artist_names = [ar.get("name", "") for ar in artists]
                if artist_name in artist_names or any(artist_name.lower() in name.lower() for name in artist_names):
                    selected_song = song
                    break
        
        # 如果没有匹配到或未提供歌手名称，使用第一个结果
        if not selected_song:
            selected_song = songs[0]
        
        song_id = selected_song.get("id")
        song_name_found = selected_song.get("name", "")
        artists = selected_song.get("ar", [])
        artist_name_found = ", ".join([ar.get("name", "") for ar in artists]) if artists else "未知"
        
        print(f"找到歌曲: {song_name_found} - {artist_name_found} (ID: {song_id})")
        
        # 获取歌词
        lyric_data = self.get_lyric(song_id)
        if not lyric_data:
            return None
        
        # 解析歌词数据
        lrc = lyric_data.get("lrc", {})
        tlyric = lyric_data.get("tlyric", {})
        klyric = lyric_data.get("klyric", {})
        
        result = {
            "song_id": song_id,
            "song_name": song_name_found,
            "artist": artist_name_found,
            "lyric": lrc.get("lyric", ""),
            "tlyric": tlyric.get("lyric", "") if tlyric else "",
            "klyric": klyric.get("lyric", "") if klyric else ""
        }
        
        return result


def main():
    """主函数，命令行接口"""
    if len(sys.argv) < 2:
        print("使用方法: python get_lyric.py <歌曲名称> [歌手名称]")
        print("示例: python get_lyric.py '海阔天空' 'Beyond'")
        sys.exit(1)
    
    song_name = sys.argv[1]
    artist_name = sys.argv[2] if len(sys.argv) > 2 else None
    
    # 创建API客户端
    api = NeteaseLyricAPI()
    
    # 获取歌词
    result = api.get_lyric_by_name(song_name, artist_name)
    
    if result:
        print("\n" + "="*50)
        print(f"歌曲: {result['song_name']}")
        print(f"歌手: {result['artist']}")
        print("="*50)
        print("\n歌词:")
        print(result['lyric'])
        
        if result['tlyric']:
            print("\n翻译歌词:")
            print(result['tlyric'])
        
        if result['klyric']:
            print("\n音译歌词:")
            print(result['klyric'])
    else:
        print("获取歌词失败")
        sys.exit(1)


if __name__ == "__main__":
    main()

